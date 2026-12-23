package expo.modules.morningalarm

import android.app.Notification
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

class AlarmService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private val languageRefresh = NotificationRefresh()
  private var player: MediaPlayer? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var startedAt = 0L
  private var gradual = false
  private var occurrenceAt = 0L
  private var sessionId: String? = null

  private val volumeTick = object : Runnable {
    override fun run() {
      if (player == null) return
      val progress = volumeProgress()
      val volume = if (gradual) 0.08f + 0.92f * progress else 1f
      player?.setVolume(volume, volume)
      if (progress < 1f) handler.postDelayed(this, 1_000L)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    activeService = this
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int =
    synchronized(AlarmScheduler) { handleStart(intent) }

  private fun handleStart(intent: Intent?): Int {
    AlarmLog.initialize(this)
    if (intent?.action == ACTION_STOP) {
      val expected = intent.getLongExtra(AlarmScheduler.EXTRA_SCHEDULED_AT, -1L)
      val expectedSession = intent.getStringExtra(AlarmPresentation.EXTRA_SESSION_ID)
      if (!AlarmPolicy.acceptsStop(expected, occurrenceAt) || (expectedSession != null && expectedSession != sessionId)) {
        if (occurrenceAt == 0L) stopSelf()
        return if (occurrenceAt == 0L) START_NOT_STICKY else START_STICKY
      }
      stopAlarm(intent.getStringExtra(EXTRA_REASON) ?: "stopped")
      return START_NOT_STICKY
    }
    val alarmId = intent?.getStringExtra(AlarmScheduler.EXTRA_ID) ?: AlarmStore.activeId(this)
    val queued = if (intent == null) AlarmQueue.recover(this, alarmId, AlarmStore.scheduledAt(this))
      else if (intent.getBooleanExtra("test", false)) null
      else AlarmQueue.next(this)
    if (intent != null) {
      val test = intent.getBooleanExtra("test", false)
      val at = intent.getLongExtra(AlarmScheduler.EXTRA_SCHEDULED_AT, -1L)
      val revision = intent.getLongExtra(AlarmScheduler.EXTRA_REVISION, -1L)
      val valid = test || (queued?.id == alarmId && queued.at == at && queued.revision == revision)
      if (!valid || AlarmQueue.busy(this)) {
        if (!AlarmStore.isRinging(this)) {
          AlarmQueue.arm(this)
          stopSelf()
          return START_NOT_STICKY
        }
        return START_STICKY
      }
    }
    if (intent == null && !AlarmStore.isRinging(this)) {
      AlarmLog.event("service_restart_rejected", "no active alarm")
      stopSelf()
      return START_NOT_STICKY
    }
    val test = intent?.getBooleanExtra("test", false) ?: AlarmStore.isTest(this)
    val config = (if (test) AlarmConfig(hour = 0, minute = 0, weekdays = emptySet(), enabled = true, gradualVolume = false, vibration = true, revision = 0) else AlarmStore.get(this, alarmId)?.takeIf { it.enabled }) ?: run {
      stopSelf()
      return START_NOT_STICKY
    }
    val scheduledAt = intent?.getLongExtra(AlarmScheduler.EXTRA_SCHEDULED_AT, System.currentTimeMillis())
      ?: AlarmStore.scheduledAt(this).takeIf { it > 0L } ?: System.currentTimeMillis()
    val recoveringOccurrence = AlarmStore.isRinging(this) && AlarmStore.scheduledAt(this) == scheduledAt
    startedAt = if (recoveringOccurrence) AlarmStore.triggeredAt(this) else System.currentTimeMillis()
    occurrenceAt = scheduledAt
    gradual = config.gradualVolume
    AlarmStore.setTest(this, test)
    AlarmStore.setRinging(this, true, startedAt, scheduledAt, if (test) AlarmConfig.ID else alarmId)
    AlarmPresentation.refreshVolumeControl()
    // Reward storage must never prevent alarm delivery.
    runCatching { RitualRewards.begin(this, scheduledAt, test, AlarmStore.activeId(this)) }
      .onFailure { AlarmLog.event("reward_receipt_failed", it.javaClass.simpleName) }
    runCatching { AlarmPresentation.begin(this, scheduledAt, test) }
      .onFailure { AlarmLog.event("session_save_failed", it.javaClass.simpleName) }
    sessionId = AlarmPresentation.state(this)["sessionId"] as? String
    AlarmLog.event("service_start", "scheduledAt=$scheduledAt")
    deliveryGeneration++
    minimalNotification = deliveryPrefs().getString("retriedSession", null) == sessionId
    acquireWakeLock()
    // Access may change between receiver delivery and foreground promotion.
    val promoted = runCatching {
      createChannel()
      check(AlarmCapabilities.ready(this)) { "Required alarm access missing" }
      startForeground(NOTIFICATION_ID, notification(initialDelivery = intent != null && !recoveringOccurrence && !minimalNotification))
    }.onFailure {
      AlarmLog.event("foreground_promotion_failed", it.javaClass.simpleName)
    }.isSuccess
    if (!promoted) {
      AlarmPresentation.end(this)
      stopAlarm("foreground-promotion-failed")
      return START_NOT_STICKY
    }
    if (queued != null) {
      if (queued.snooze) AlarmSnooze.delivered(this, alarmId)
      AlarmQueue.remove(this, alarmId)
    }
    // Notification is intentionally posted first: if Android rejects this
    // direct background launch, its full-screen PendingIntent remains the safe path.
    monitorNotification(scheduledAt, deliveryGeneration, 500L)
    monitorNotification(scheduledAt, deliveryGeneration, 1_500L)
    monitorNotification(scheduledAt, deliveryGeneration, 5_000L, repeat = true)
    if (intent != null && !recoveringOccurrence) launchWakeScreenIfInteractive()
    runCatching { startSound(config) }
      .onSuccess { AlarmLog.event("playback_started") }
      .onFailure {
        AlarmLog.event("playback_failed", it.javaClass.simpleName)
        player?.release()
        player = null
      }
    if (test) handler.postDelayed({ if (occurrenceAt == scheduledAt && AlarmStore.isTest(this)) stopAlarm("timeout") }, 30_000L)
    if (config.vibration) startVibration()
    AlarmEvents.emit("alarmTriggered", stateMap(this))
    return START_STICKY
  }

  private fun acquireWakeLock() {
    val power = getSystemService(PowerManager::class.java)
    wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "geeta:morning-alarm").apply {
      setReferenceCounted(false)
      acquire(10 * 60_000L)
    }
  }

  private fun startSound(config: AlarmConfig) {
    MusicService.takeOwnership("alarm")
    val local = if (AlarmPolicy.useDownloadedTone(config.toneKind)) runCatching { ContentFiles.resolve(this, ContentFiles.key(config.toneKey)) }.getOrNull() else null
    val cycleTrack = if (AlarmPolicy.useDownloadedTone(config.toneKind)) runCatching { AlarmCycles.session(this, ContentFiles.key(config.toneKey), occurrenceAt, config.id) }.getOrNull() else null
    val cycleFile = runCatching { AlarmCycles.resolveSession(this, cycleTrack) }.getOrNull()
    val choices = listOfNotNull(
      cycleFile?.let { android.net.Uri.fromFile(it) to "cycle" },
      local?.let { android.net.Uri.fromFile(it) to ContentFiles.key(config.toneKey) },
      RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)?.let { it to "system" },
      RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)?.let { it to "notification" },
    )
    var failure: Throwable? = null
    for ((uri, actual) in choices) {
      try {
        playUri(config, uri)
        createDeviceProtectedStorageContext().getSharedPreferences("alarm-cycle-playback", Context.MODE_PRIVATE).edit()
          .putString("title", if (actual == "cycle") cycleTrack?.getString("title") else if (actual == ContentFiles.key(config.toneKey)) ContentFiles.metadata(this, actual)["title"] else null)
          .putString("revision", if (actual == "cycle") cycleTrack?.getString("revision") else null).apply()
        ContentFiles.report(this, actual, if (config.toneKind != "system" && (actual == "system" || actual == "notification")) if (local == null) "Selected sound unavailable" else "Selected sound failed" else null)
        return
      } catch (error: Throwable) {
        failure = error
        player?.release()
        player = null
      }
    }
    createDeviceProtectedStorageContext().getSharedPreferences("alarm-cycle-playback", Context.MODE_PRIVATE).edit().clear().apply()
    ContentFiles.report(this, "silent", "All sound sources failed")
    throw failure ?: IllegalStateException("No alarm sound available")
  }

  private fun playUri(config: AlarmConfig, uri: android.net.Uri) {
    val sound = MediaPlayer()
    player = sound
    sound.apply {
      setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )
      setDataSource(this@AlarmService, uri)
      isLooping = true
      prepare()
      val initial = if (config.gradualVolume) 0.08f else 1f
      setVolume(initial, initial)
      start()
    }
    handler.post(volumeTick)
  }

  @Suppress("DEPRECATION")
  private fun startVibration() {
    val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      getSystemService(VibratorManager::class.java).defaultVibrator
    } else {
      getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
    val pattern = longArrayOf(0, 600, 350, 600, 350, 900)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0))
    } else {
      vibrator.vibrate(pattern, 0)
    }
  }

  @Suppress("DEPRECATION")
  private fun cancelVibration() {
    val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      getSystemService(VibratorManager::class.java).defaultVibrator
    } else {
      getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
    vibrator.cancel()
  }

  private fun createChannel() = AlarmNotification.createChannel(this)

  private fun launchWakeScreenIfInteractive() {
    val allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
    if (!allowed || !getSystemService(PowerManager::class.java).isInteractive) {
      AlarmLog.event("direct_activity_launch_skipped", "occurrence=$occurrenceAt allowed=$allowed")
      return
    }
    AlarmLog.event("direct_activity_launch_attempted", "occurrence=$occurrenceAt")
    runCatching { startActivity(AlarmActivity.intent(this)) }
      .onSuccess { AlarmLog.event("direct_activity_launch_requested", "occurrence=$occurrenceAt") }
      .onFailure { AlarmLog.event("direct_activity_launch_failed", "occurrence=$occurrenceAt ${it.javaClass.simpleName}") }
  }

  private fun notification(initialDelivery: Boolean): Notification =
    AlarmNotification.build(this, occurrenceAt, initialDelivery, minimalNotification)

  private var minimalNotification = false
  private var deliveryGeneration = 0L
  private fun deliveryPrefs() = createDeviceProtectedStorageContext().getSharedPreferences("alarm_delivery", Context.MODE_PRIVATE)
  private fun monitorNotification(at: Long, generation: Long, delay: Long, repeat: Boolean = false) {
    handler.postDelayed({
      if (!AlarmDeliveryPolicy.callbackActive(at, occurrenceAt, generation, deliveryGeneration, AlarmStore.isRinging(this))) return@postDelayed
      val present = runCatching { getSystemService(NotificationManager::class.java).activeNotifications.any { it.id == NOTIFICATION_ID && it.notification.extras.getLong(AlarmScheduler.EXTRA_SCHEDULED_AT, -1L) == at } }
        .onFailure { AlarmLog.event("notification_presence_unknown", "occurrence=$at ${it.javaClass.simpleName}") }.getOrNull()
      AlarmLog.event("notification_presence", "occurrence=$at present=$present minimal=$minimalNotification")
      if (present == true && AlarmStore.isTest(this) && deliveryPrefs().getLong("failedAt", 0L) < at) deliveryPrefs().edit().remove("failedAt").apply()
      val action = AlarmDeliveryPolicy.presenceAction(present, minimalNotification)
      if (action != "monitor") {
        if (action == "retry") {
          minimalNotification = true
          deliveryPrefs().edit().putString("retriedSession", sessionId).apply()
          val posted = runCatching { getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification(initialDelivery = false)) }
            .onFailure { AlarmLog.event("notification_retry_failed", "occurrence=$at ${it.javaClass.simpleName}") }.isSuccess
          if (!posted) { deliveryFailed(at); return@postDelayed }
          monitorNotification(at, generation, 500L)
          monitorNotification(at, generation, 1_500L)
        } else { deliveryFailed(at); return@postDelayed }
      }
      if (repeat) monitorNotification(at, generation, 5_000L, repeat = true)
    }, delay)
  }
  private fun deliveryFailed(at: Long) {
    AlarmLog.event("notification_delivery_failed", "occurrence=$at")
    deliveryPrefs().edit().putLong("failedAt", at).apply()
    stopAlarm("notification-delivery-failed")
  }

  private fun stopAlarm(reason: String, finishService: Boolean = true) {
    AlarmLog.event("alarm_stop", "occurrence=$occurrenceAt reason=$reason")
    deliveryGeneration++
    handler.removeCallbacksAndMessages(null)
    languageRefresh.complete()
    player?.runCatching { stop() }
    player?.release()
    player = null
    cancelVibration()
    wakeLock?.takeIf { it.isHeld }?.release()
    wakeLock = null
    if (reason != "snoozed") runCatching { AlarmCycles.releaseSession(this, occurrenceAt, AlarmStore.activeId(this)) }
    AlarmStore.setRinging(this, false)
    AlarmPresentation.refreshVolumeControl()
    AlarmStore.setTest(this, false)
    if (reason == "notification-delivery-failed" || reason == "timeout" || reason == "foreground-promotion-failed" || reason == "service-destroyed") {
      AlarmPresentation.end(this, reason, sessionId)
      AlarmActivity.finishVisible()
    }
    AlarmEvents.emit("alarmStopped", mapOf("reason" to reason, "sessionId" to sessionId))
    stopForeground(STOP_FOREGROUND_REMOVE)
    if (finishService) stopSelf()
    AlarmQueue.arm(this)
  }

  private fun volumeProgress(): Float {
    if (!gradual) return 1f
    return ((System.currentTimeMillis() - startedAt).toFloat() / GRADUAL_MS).coerceIn(0f, 1f)
  }

  override fun onDestroy() {
    if (activeService === this) activeService = null
    if (player != null || wakeLock != null) stopAlarm("service-destroyed")
    super.onDestroy()
  }

  companion object {
    @Volatile private var activeService: AlarmService? = null
    fun refreshLanguage() {
      val service = activeService ?: return
      if (!service.languageRefresh.request()) return
      service.handler.post {
        service.languageRefresh.complete()
        if (activeService === service && AlarmStore.isRinging(service)) {
          service.createChannel()
          runCatching { service.getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, service.notification(initialDelivery = false)) }
            .onFailure { AlarmLog.event("notification_refresh_failed", "occurrence=${service.occurrenceAt} ${it.javaClass.simpleName}") }
        }
      }
    }
    const val CHANNEL_ID = "morning-ritual-native-alarm-v3"
    const val LEGACY_CHANNEL_V1 = "morning-ritual-native-alarm-v1"
    const val LEGACY_CHANNEL_V2 = "morning-ritual-native-alarm-v2"
    private const val ACTION_START = "expo.modules.morningalarm.START"
    private const val ACTION_STOP = "expo.modules.morningalarm.STOP"
    private const val EXTRA_REASON = "reason"
    private const val NOTIFICATION_ID = 6420
    private const val GRADUAL_MS = 2 * 60_000L

    fun startIntent(context: Context, scheduledAt: Long) =
      Intent(context, AlarmService::class.java)
        .setAction(ACTION_START)
        .putExtra(AlarmScheduler.EXTRA_SCHEDULED_AT, scheduledAt)

    fun stopIntent(context: Context, reason: String, occurrence: Long = AlarmStore.scheduledAt(context), session: String? = null) =
      Intent(context, AlarmService::class.java)
        .setAction(ACTION_STOP)
        .putExtra(EXTRA_REASON, reason)
        .putExtra(AlarmPresentation.EXTRA_SESSION_ID, session)
        .putExtra(AlarmScheduler.EXTRA_SCHEDULED_AT, occurrence)

    fun stateMap(context: Context): Map<String, Any?> {
      val triggeredAt = AlarmStore.triggeredAt(context)
      val progress = if (!AlarmStore.isRinging(context)) 0.0 else if (AlarmStore.isTest(context) || AlarmStore.active(context)?.gradualVolume == false) 1.0 else
        ((System.currentTimeMillis() - triggeredAt).toDouble() / GRADUAL_MS).coerceIn(0.0, 1.0)
      return mapOf(
        "snoozeAvailable" to AlarmSnooze.available(context),
        "ringing" to AlarmStore.isRinging(context),
        "triggeredAt" to triggeredAt.toDouble(),
        "scheduledAt" to AlarmStore.scheduledAt(context).toDouble(),
        "volumeProgress" to progress,
        "actualTone" to ContentFiles.playback(context)["actualTone"],
        "fallbackReason" to ContentFiles.playback(context)["fallbackReason"],
        "toneRevision" to (context.createDeviceProtectedStorageContext().getSharedPreferences("alarm-cycle-playback", Context.MODE_PRIVATE).getString("revision", null) ?: ContentFiles.playback(context)["toneRevision"]),
        "trackTitle" to context.createDeviceProtectedStorageContext().getSharedPreferences("alarm-cycle-playback", Context.MODE_PRIVATE).getString("title", null),
      )
    }
    fun pauseForSnooze(context: Context, occurrence: Long) {
      val service = activeService
      check(service != null && service.occurrenceAt == occurrence) { "Alarm service unavailable" }
      service.stopAlarm("snoozed")
    }
    fun canPauseForSnooze(occurrence: Long) = activeService?.let { it.occurrenceAt == occurrence && it.player != null } == true
  }
}

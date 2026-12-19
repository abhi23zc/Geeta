package expo.modules.morningalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AlarmStopReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    AlarmController.dismiss(context, expectedAt = intent.getLongExtra(AlarmScheduler.EXTRA_SCHEDULED_AT, -1L),
      expectedSession = intent.getStringExtra(AlarmPresentation.EXTRA_SESSION_ID))
  }
}

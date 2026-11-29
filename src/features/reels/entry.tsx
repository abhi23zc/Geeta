import { TextR } from "@/components/ritual-ui";
import { useLanguage } from "@/i18n/provider";
import { useRouter } from "expo-router";
import { ChevronRight, Clapperboard } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
export function ReelsEntry() {
  const router = useRouter(),
    { text } = useLanguage();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text("Spiritual Reels")}
      onPress={() => router.push("/reels")}
      style={styles.card}
    >
      <View style={styles.icon}>
        <Clapperboard color="#f9b26b" size={25} />
      </View>
      <View style={{ flex: 1 }}>
        <TextR style={styles.title}>{text("Spiritual Reels")}</TextR>
        <TextR style={styles.subtitle}>
          {text("A little wisdom. A deeper connection.")}
        </TextR>
      </View>
      <ChevronRight color="#f9b26b" size={20} />
    </Pressable>
  );
}
const styles = StyleSheet.create({
  card: {
    marginHorizontal: 0,
    marginBottom: 16,
    padding: 18,
    borderRadius: 24,
    backgroundColor: "#272220",
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  icon: { borderRadius: 16, padding: 12, backgroundColor: "#483329" },
  title: { color: "#fff6ed", fontWeight: "700", fontSize: 18 },
  subtitle: { color: "#d0bdb0", fontSize: 12, marginTop: 5 },
});

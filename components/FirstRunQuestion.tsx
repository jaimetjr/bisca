import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/shared/constants/colors';
import { useContentPadding } from '@shared/hooks/useContentPadding';
import { t } from '@/shared/i18n';

interface FirstRunQuestionProps {
  onKnowsGame: () => void;
  onNewToGame: () => void;
  onSignIn: () => void;
}

/**
 * The first thing a new player sees: one question, then straight into a hand.
 * A plain view and not a Modal, because a Modal would sit on top of whatever
 * screen an invite link opens.
 */
export default function FirstRunQuestion({ onKnowsGame, onNewToGame, onSignIn }: FirstRunQuestionProps) {
  const insets = useSafeAreaInsets();
  const contentPadding = useContentPadding(24);

  return (
    <View style={styles.root} testID="first-run-question">
      <LinearGradient
        colors={[Colors.backgroundDark, Colors.background, Colors.backgroundDark]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        contentContainerStyle={[styles.content, {
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: contentPadding,
        }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logo}>
          <MaterialCommunityIcons name="cards-playing" size={52} color={Colors.gold} />
        </View>
        <Text style={styles.appName}>{t('home.title')}</Text>
        <Text style={styles.question}>{t('firstRun.title')}</Text>

        <Pressable
          style={({ pressed }) => [styles.option, styles.yes, pressed && styles.pressed]}
          onPress={onKnowsGame}
          testID="first-run-yes"
        >
          <MaterialCommunityIcons name="cards" size={28} color={Colors.textDark} />
          <View style={styles.optionText}>
            <Text style={[styles.optionTitle, { color: Colors.textDark }]}>{t('firstRun.yes')}</Text>
            <Text style={[styles.optionDesc, { color: 'rgba(0,0,0,0.6)' }]}>{t('firstRun.yesDesc')}</Text>
          </View>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.option, styles.no, pressed && styles.pressed]}
          onPress={onNewToGame}
          testID="first-run-no"
        >
          <MaterialCommunityIcons name="school" size={28} color={Colors.successText} />
          <View style={styles.optionText}>
            <Text style={styles.optionTitle}>{t('firstRun.no')}</Text>
            <Text style={styles.optionDesc}>{t('home.practiceDesc')}</Text>
          </View>
        </Pressable>

        <Pressable style={styles.signIn} onPress={onSignIn} testID="first-run-sign-in">
          <Text style={styles.signInText}>{t('auth.haveAccountSignIn')}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { flexGrow: 1, justifyContent: 'center', gap: 14 },
  logo: { alignItems: 'center' },
  appName: { fontSize: 32, fontFamily: 'Inter_700Bold', color: Colors.gold, textAlign: 'center', letterSpacing: 2 },
  question: { fontSize: 22, fontFamily: 'Inter_700Bold', color: Colors.white, textAlign: 'center', marginBottom: 16 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingVertical: 18, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  yes: { backgroundColor: Colors.gold, borderColor: Colors.gold },
  no: { backgroundColor: 'rgba(46, 125, 50, 0.15)', borderColor: 'rgba(46, 125, 50, 0.5)' },
  optionText: { flex: 1 },
  optionTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', color: Colors.white },
  optionDesc: { fontSize: 13, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 2 },
  signIn: { minHeight: 48, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  signInText: { fontSize: 14, fontFamily: 'Inter_500Medium', color: Colors.textSecondary, textAlign: 'center' },
});

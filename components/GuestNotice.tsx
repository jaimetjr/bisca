import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Colors from '@/shared/constants/colors';
import { t } from '@/shared/i18n';

/** Stands in for a screen that only has content for people with an account. */
export default function GuestNotice() {
  return (
    <View style={styles.root} testID="guest-notice">
      <MaterialCommunityIcons name="account-lock-outline" size={48} color={Colors.gold} />
      <Text style={styles.text}>{t('guest.accountNeeded')}</Text>
      <Pressable
        style={({ pressed }) => [styles.button, styles.primary, pressed && { opacity: 0.85 }]}
        onPress={() => router.push({ pathname: '/(auth)/login', params: { mode: 'signup' } })}
        testID="guest-create-account"
      >
        <Text style={styles.primaryText}>{t('auth.createAccount')}</Text>
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && { opacity: 0.75 }]}
        onPress={() => router.push('/(auth)/login')}
        testID="guest-sign-in"
      >
        <Text style={styles.secondaryText}>{t('auth.signIn')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 },
  text: { color: Colors.white, fontSize: 15, lineHeight: 22, fontFamily: 'Inter_500Medium', textAlign: 'center', marginBottom: 8 },
  button: {
    alignSelf: 'stretch', minHeight: 48, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.whiteAlpha,
  },
  primary: { backgroundColor: Colors.gold, borderColor: Colors.gold },
  primaryText: { color: Colors.textDark, fontSize: 16, fontFamily: 'Inter_700Bold' },
  secondaryText: { color: Colors.white, fontSize: 15, fontFamily: 'Inter_600SemiBold' },
});

import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { vwClient } from '@/cloud/provider';
import { FEATURES } from '@/config/features';
import { loadProfile } from '@/db/database';
import { vehicleInfo } from '@/domain/vehicle';
import { useCar } from '@/hub/car-store';
import { useSettings } from '@/hub/settings-store';
import { Field } from '@/ui/form';
import { Section } from '@/ui/list';
import { AppText } from '@/ui/text';
import { spacing, useTheme } from '@/ui/theme';

type Step = 'phone' | 'code';

export default function ConnectScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const setLinked = useCar((s) => s.setLinked);
  const expired = useCar((s) => s.linked && s.needsSignIn);
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const configured = vwClient().configured;

  async function sendCode() {
    setBusy(true);
    setError(null);
    try {
      await vwClient().requestCode(phone);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStep('code');
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const profile = await vwClient().confirmCode(code);
      // A different car's account: its history isn't this one's, so start clean.
      const previous = await loadProfile().catch(() => null);
      if (previous?.vin && profile.vin && previous.vin !== profile.vin) await useCar.getState().wipe();
      // Start from the model's tank size when it's known; the owner can change it in Garage.
      const tankL = vehicleInfo(profile).spec.tankL;
      if (tankL) useSettings.getState().update({ tankL });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // The sign-in screen gives way to the app on its own once linked.
      setLinked(true);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const canSend = phone.replace(/\D/g, '').length === 10 && !busy;
  const canConfirm = code.replace(/\D/g, '').length === 6 && !busy;

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xxl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <View style={styles.intro}>
        <AppText variant="largeTitle">Pitstop</AppText>
        <AppText variant="title3">{expired ? 'Sign in again' : 'Sign in with My Volkswagen'}</AppText>
        <AppText variant="subhead" color="secondaryLabel">
          {expired
            ? 'Your Volkswagen session expired. Sign in again to see your car; your history and logbook are still here.'
            : 'Use the phone number and one-time code you use for the official Volkswagen app. Pitstop reads your own car’s data; nothing is shared, and everything stays on this phone.'}
        </AppText>
      </View>

      {!configured ? (
        <Section
          footer={
            __DEV__
              ? 'Run `node scripts/fetch-vw-keys.mjs` in the project, then restart the dev server.'
              : 'This build was made without its Volkswagen access keys. Install the latest version of Pitstop.'
          }>
          <View style={styles.rowPad}>
            <AppText variant="body" color="orange">
              {__DEV__ ? 'Cloud keys aren’t set up yet.' : 'Signing in isn’t available in this build.'}
            </AppText>
          </View>
        </Section>
      ) : step === 'phone' ? (
        <Section header="Mobile number" footer="The number registered with your Volkswagen connected-car account.">
          <Field
            label="+91"
            value={phone}
            onChangeText={setPhone}
            keyboardType="number-pad"
            placeholder="10-digit number"
            autoFocus
            maxLength={10}
          />
        </Section>
      ) : (
        <Section header="Verification code" footer={`Sent to the number ending ${phone.slice(-4)}.`}>
          <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" placeholder="6-digit code" autoFocus maxLength={6} />
        </Section>
      )}

      {error ? (
        <AppText variant="footnote" color="red" style={styles.error}>
          {error}
        </AppText>
      ) : null}

      {configured ? (
        <Pressable
          accessibilityRole="button"
          disabled={step === 'phone' ? !canSend : !canConfirm}
          onPress={step === 'phone' ? sendCode : confirm}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.blue, opacity: (step === 'phone' ? canSend : canConfirm) ? (pressed ? 0.8 : 1) : 0.4 },
          ]}>
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <AppText variant="headline" style={styles.buttonLabel}>
              {step === 'phone' ? 'Send code' : 'Verify & connect'}
            </AppText>
          )}
        </Pressable>
      ) : null}

      {step === 'code' ? (
        <View style={styles.codeActions}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => vwClient().resendCode().catch(() => {})}>
            <AppText variant="subhead" color="blue">
              Resend code
            </AppText>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => setStep('phone')}>
            <AppText variant="subhead" color="secondaryLabel">
              Change number
            </AppText>
          </Pressable>
        </View>
      ) : null}

      {FEATURES.demo ? (
        <Pressable accessibilityRole="button" onPress={() => {
            useSettings.getState().update({ demoMode: true });
            useCar.getState().refresh();
          }} style={styles.demo}>
          <AppText variant="subhead" color="secondaryLabel" align="center">
            Development build: explore with demo data
          </AppText>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}


function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    gap: spacing.xl,
    paddingBottom: spacing.xxl * 2,
  },
  intro: {
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.sm,
  },
  rowPad: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  error: {
    paddingHorizontal: spacing.lg,
  },
  button: {
    height: 50,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: {
    color: '#FFFFFF',
  },
  demo: {
    paddingVertical: spacing.md,
  },
  codeActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
});

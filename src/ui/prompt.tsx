import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { create } from 'zustand';

import { AppText } from './text';
import { radius, spacing, useTheme } from './theme';

export interface PromptOptions {
  title: string;
  message?: string;
  defaultValue?: string;
  keyboardType?: KeyboardTypeOptions;
  onSubmit: (text: string) => void;
}

/** `seq` changes with every prompt, so a new dialog starts from its own default text. */
const usePromptStore = create<{ current: PromptOptions | null; seq: number }>(() => ({ current: null, seq: 0 }));

/**
 * Asks for one line of text. iOS uses the system prompt; Android has none (Alert.prompt is
 * iOS-only), so a small dialog drawn by <PromptHost /> stands in.
 */
export function promptText(options: PromptOptions) {
  if (Platform.OS === 'ios') {
    Alert.prompt(options.title, options.message, options.onSubmit, 'plain-text', options.defaultValue ?? '', options.keyboardType);
    return;
  }
  usePromptStore.setState((s) => ({ current: options, seq: s.seq + 1 }));
}

/** Mount once near the app root; renders the Android prompt dialog. */
export function PromptHost() {
  const current = usePromptStore((s) => s.current);
  const seq = usePromptStore((s) => s.seq);
  if (Platform.OS === 'ios' || !current) return null;
  return <PromptDialog key={seq} {...current} />;
}

const close = () => usePromptStore.setState({ current: null });

function PromptDialog(current: PromptOptions) {
  const theme = useTheme();
  const [text, setText] = useState(current.defaultValue ?? '');
  const submit = () => {
    close();
    current.onSubmit(text);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.backdrop} behavior="height">
        <View style={[styles.dialog, { backgroundColor: theme.card }]} accessibilityViewIsModal>
          <AppText variant="headline">{current.title}</AppText>
          {current.message ? (
            <AppText variant="subhead" color="secondaryLabel">
              {current.message}
            </AppText>
          ) : null}
          <TextInput
            value={text}
            onChangeText={setText}
            keyboardType={current.keyboardType}
            autoFocus
            selectTextOnFocus
            onSubmitEditing={submit}
            accessibilityLabel={current.title}
            style={[styles.input, { color: theme.label, borderColor: theme.separator }]}
          />
          <View style={styles.buttons}>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={close}>
              <AppText variant="body" color="blue">
                Cancel
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={submit}>
              <AppText variant="headline" color="blue">
                OK
              </AppText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(0,0,0,0.5)' },
  dialog: { borderRadius: radius.card, padding: spacing.xl, gap: spacing.md },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.control, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontSize: 17 },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.xl, paddingTop: spacing.sm },
});

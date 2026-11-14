import React from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type ChatInputProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  isLoading: boolean;
  placeholder?: string;
  onPressCamera?: () => void;
};

export function ChatInput({
  value,
  onChangeText,
  onSend,
  isLoading,
  placeholder = 'Ask Scout anything...',
  onPressCamera,
}: ChatInputProps) {
  const isSendDisabled = !value.trim() || isLoading;

  return (
    <View style={styles.inputContainer}>
      {onPressCamera && (
        <TouchableOpacity
          style={styles.cameraButton}
          onPress={onPressCamera}
          disabled={isLoading}
          accessibilityRole="button"
          accessibilityLabel="Take picture with Scout Lens"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.cameraIcon}>📷</Text>
        </TouchableOpacity>
      )}

      <TextInput
        style={styles.chatInput}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        value={value}
        onChangeText={onChangeText}
        editable={!isLoading}
        onSubmitEditing={onSend}
        returnKeyType="send"
      />
      <TouchableOpacity
        style={[styles.sendButton, isSendDisabled && styles.sendButtonDisabled]}
        onPress={onSend}
        disabled={isSendDisabled}
        accessibilityRole="button"
        accessibilityLabel="Send message"
      >
        {isLoading ? (
          <ActivityIndicator color="#ffffff" size="small" />
        ) : (
          <Text style={styles.sendButtonText}>Send</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  inputContainer: {
    flexDirection: 'row',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    backgroundColor: '#ffffff',
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    alignItems: 'center',
  },
  cameraButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
  },
  cameraIcon: {
    fontSize: 20,
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginRight: 10,
    fontSize: 16,
    color: '#0f172a',
  },
  sendButton: {
    backgroundColor: '#2563eb',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
  },
  sendButtonDisabled: {
    backgroundColor: '#93c5fd',
  },
  sendButtonText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 15,
  },
});


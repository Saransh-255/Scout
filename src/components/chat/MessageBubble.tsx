import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Markdown from 'react-native-markdown-display';
import { Message } from '@/types/chat';
import { botMarkdownStyles, userMarkdownStyles } from './markdownStyles';

type MessageBubbleProps = {
  message: Message;
};

export const MessageBubble = React.memo(function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <View style={[styles.bubble, isUser ? styles.userBubble : styles.botBubble]}>
      {message.imageUri ? (
        <Image
          source={{ uri: message.imageUri }}
          style={styles.bubbleImage}
          resizeMode="cover"
        />
      ) : null}
      <Markdown style={isUser ? userMarkdownStyles : botMarkdownStyles}>
        {message.content}
      </Markdown>
    </View>
  );
});

const styles = StyleSheet.create({
  bubble: {
    padding: 14,
    borderRadius: 16,
    marginBottom: 12,
    maxWidth: '85%',
  },
  bubbleImage: {
    width: 220,
    height: 160,
    borderRadius: 12,
    marginBottom: 8,
  },
  userBubble: {
    backgroundColor: '#2563eb',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  botBubble: {
    backgroundColor: '#f1f5f9',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
  },
});


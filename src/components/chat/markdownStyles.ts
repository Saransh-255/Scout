import { Platform, StyleSheet } from 'react-native';

export const botMarkdownStyles = StyleSheet.create({
  body: {
    color: '#1e293b',
    fontSize: 16,
    lineHeight: 22,
  },
  paragraph: {
    marginTop: 0,
    marginBottom: 8,
  },
  heading1: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0f172a',
    marginVertical: 6,
  },
  heading2: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginVertical: 4,
  },
  heading3: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
    marginVertical: 4,
  },
  code_inline: {
    backgroundColor: '#e2e8f0',
    color: '#0f172a',
    borderRadius: 4,
    paddingHorizontal: 4,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 14,
  },
  code_block: {
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 13,
    marginVertical: 6,
  },
  fence: {
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 13,
    marginVertical: 6,
  },
  link: {
    color: '#2563eb',
    textDecorationLine: 'underline',
  },
  bullet_list: {
    marginVertical: 4,
  },
  ordered_list: {
    marginVertical: 4,
  },
  blockquote: {
    backgroundColor: '#f1f5f9',
    borderLeftColor: '#94a3b8',
    borderLeftWidth: 4,
    paddingHorizontal: 8,
    marginVertical: 4,
  },
});

export const userMarkdownStyles = StyleSheet.create({
  body: {
    color: '#ffffff',
    fontSize: 16,
    lineHeight: 22,
  },
  paragraph: {
    marginTop: 0,
    marginBottom: 0,
  },
  code_inline: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    color: '#ffffff',
    borderRadius: 4,
    paddingHorizontal: 4,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 14,
  },
  code_block: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    color: '#ffffff',
    borderRadius: 8,
    padding: 8,
    marginVertical: 4,
  },
  fence: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    color: '#ffffff',
    borderRadius: 8,
    padding: 8,
    marginVertical: 4,
  },
  link: {
    color: '#ffffff',
    textDecorationLine: 'underline',
  },
});


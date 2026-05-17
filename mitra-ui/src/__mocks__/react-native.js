module.exports = {
  View: 'View',
  Text: 'Text',
  Pressable: 'Pressable',
  TouchableOpacity: 'TouchableOpacity',
  Image: 'Image',
  ScrollView: 'ScrollView',
  FlatList: 'FlatList',
  SectionList: 'SectionList',
  ActivityIndicator: 'ActivityIndicator',
  Animated: {
    View: 'AnimatedView',
    ScrollView: 'AnimatedScrollView',
    Image: 'AnimatedImage',
  },
  Dimensions: {
    get: jest.fn(() => ({ width: 0, height: 0 })),
  },
  PixelRatio: {
    get: jest.fn(() => 1),
  },
  Platform: {
    OS: 'ios',
    Version: 1,
    select: (options) => options.ios,
  },
  StyleSheet: {
    create: (styles) => styles,
    flatten: (styles) => (Array.isArray(styles) ? styles.reduce((acc, s) => ({ ...acc, ...s }), {}) : styles || {}),
  },
  UIManager: {
    getViewManagerConfig: jest.fn(() => ({})),
  },
  PlatformColor: jest.fn(() => ''),
  DynamicColorIOS: jest.fn(() => ''),
};

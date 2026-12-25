const transformer = require('@expo/metro-config/babel-transformer');
// Bundle the original Figma exports as XML for react-native-svg.
exports.transform = args => transformer.transform(args.filename.endsWith('.svg')
  ? { ...args, src: 'module.exports = ' + JSON.stringify(args.src) + ';' }
  : args);

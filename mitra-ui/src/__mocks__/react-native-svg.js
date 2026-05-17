const React = require('react');

const MockSvg = (props) => React.createElement('svg', { ...props }, props.children);
MockSvg.displayName = 'Svg';

const MockPath = (props) => React.createElement('path', { ...props }, props.children);
MockPath.displayName = 'Path';

const MockRect = (props) => React.createElement('rect', { ...props }, props.children);
MockRect.displayName = 'Rect';

const MockCircle = (props) => React.createElement('circle', { ...props }, props.children);
MockCircle.displayName = 'Circle';

const MockG = (props) => React.createElement('g', { ...props }, props.children);
MockG.displayName = 'G';

const MockText = (props) => React.createElement('text', { ...props }, props.children);
MockText.displayName = 'Text';

const MockTSpan = (props) => React.createElement('tspan', { ...props }, props.children);
MockTSpan.displayName = 'TSpan';

const MockUse = (props) => React.createElement('use', { ...props }, props.children);
MockUse.displayName = 'Use';

const MockImage = (props) => React.createElement('image', { ...props }, props.children);
MockImage.displayName = 'Image';

const MockClipPath = (props) => React.createElement('clipPath', { ...props }, props.children);
MockClipPath.displayName = 'ClipPath';

const MockDefs = (props) => React.createElement('defs', { ...props }, props.children);
MockDefs.displayName = 'Defs';

const MockMask = (props) => React.createElement('mask', { ...props }, props.children);
MockMask.displayName = 'Mask';

module.exports = MockSvg;
module.exports.default = MockSvg;
module.exports.Svg = MockSvg;
module.exports.Path = MockPath;
module.exports.Rect = MockRect;
module.exports.Circle = MockCircle;
module.exports.G = MockG;
module.exports.Text = MockText;
module.exports.TSpan = MockTSpan;
module.exports.Use = MockUse;
module.exports.Image = MockImage;
module.exports.ClipPath = MockClipPath;
module.exports.Defs = MockDefs;
module.exports.Mask = MockMask;

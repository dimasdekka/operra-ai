import { jsxs, jsx } from 'react/jsx-runtime';
import { useState, useRef, useEffect } from 'react';

function styleInject(css, ref) {
  if ( ref === void 0 ) ref = {};
  var insertAt = ref.insertAt;

  if (!css || typeof document === 'undefined') { return; }

  var head = document.head || document.getElementsByTagName('head')[0];
  var style = document.createElement('style');
  style.type = 'text/css';

  if (insertAt === 'top') {
    if (head.firstChild) {
      head.insertBefore(style, head.firstChild);
    } else {
      head.appendChild(style);
    }
  } else {
    head.appendChild(style);
  }

  if (style.styleSheet) {
    style.styleSheet.cssText = css;
  } else {
    style.appendChild(document.createTextNode(css));
  }
}

var css_248z = ".pointer-events-none{pointer-events:none}.fixed{position:fixed}.absolute{position:absolute}.inset-0{inset:0}.inset-x-0{left:0;right:0}.left-1\\/2{left:50%}.top-0{top:0}.top-\\[--top\\]{top:var(--top)}.top-\\[calc\\(var\\(--small-height\\)\\*0\\.5\\)\\]{top:calc(var(--small-height)*.5)}.z-\\[9999\\]{z-index:9999}.ml-\\[calc\\(var\\(--small-height\\)\\*1\\.14\\)\\]{margin-left:calc(var(--small-height)*1.14)}.hidden{display:none}.aspect-square{aspect-ratio:1/1}.h-\\[--small-height\\]{height:var(--small-height)}.h-\\[calc\\(var\\(--small-height\\)\\*0\\.24\\)\\]{height:calc(var(--small-height)*.24)}.w-\\[--small-width\\]{width:var(--small-width)}.animate-\\[turn-to-large_0\\.4s_ease-out_both\\]{animation:turn-to-large .4s ease-out both}.animate-\\[turn-to-small_0\\.4s_ease-out_both\\]{animation:turn-to-small .4s ease-out both}.cursor-pointer{cursor:pointer}.select-none{-webkit-user-select:none;-moz-user-select:none;user-select:none}.overflow-hidden{overflow:hidden}.rounded-\\[--small-height\\]{border-radius:var(--small-height)}.rounded-full{border-radius:9999px}.bg-black{--tw-bg-opacity:1;background-color:rgb(0 0 0/var(--tw-bg-opacity))}.text-white{--tw-text-opacity:1;color:rgb(255 255 255/var(--tw-text-opacity))}.duration-300{transition-duration:.3s}.\\[background-color\\:\\#080928\\]{background-color:#080928}.\\[background\\:radial-gradient\\(\\#6667ac\\2c transparent_50\\%\\)_33\\.3\\%_10\\%\\/75\\%_50\\%_no-repeat\\2c radial-gradient\\(\\#454680\\2c transparent_50\\%\\)_60\\%_85\\%\\/50\\%_50\\%_no-repeat\\]{background:radial-gradient(#6667ac,transparent 50%) 33.3% 10%/75% 50% no-repeat,radial-gradient(#454680,transparent 50%) 60% 85%/50% 50% no-repeat}.\\[box-shadow\\:inset_0_0_0\\.25em_\\#4c4da3\\]{box-shadow:inset 0 0 .25em #4c4da3}.\\[box-shadow\\:inset_0_0_0_1\\.5px_rgb\\(255_255_255\\/0\\.15\\)\\2c 0_1px_2px_rgb\\(0_0_0\\/0\\.2\\)\\]{box-shadow:inset 0 0 0 1.5px hsla(0,0%,100%,.15),0 1px 2px rgb(0 0 0/.2)}.\\[transform\\:translate\\(-50\\%\\)_scale\\(var\\(--scale\\2c 1\\)\\)\\]{transform:translate(-50%) scale(var(--scale,1))}.\\[transform\\:translate\\(-50\\%\\2c -50\\%\\)\\]{transform:translate(-50%,-50%)}@keyframes turn-to-large{50%{border-radius:var(--large-radius);box-shadow:inset 0 0 0 1.5px hsla(0,0%,100%,.1),0 16px 40px rgb(0 0 0/.7);height:calc(var(--large-height)*1.02);width:calc(var(--large-width)*1.02)}to{border-radius:var(--large-radius);box-shadow:inset 0 0 0 1.5px hsla(0,0%,100%,.1),0 16px 40px rgb(0 0 0/.7);height:var(--large-height);width:var(--large-width)}}@keyframes turn-to-small{0%{border-radius:var(--large-radius);box-shadow:inset 0 0 0 1.5px hsla(0,0%,100%,.1),0 16px 40px rgb(0 0 0/.7);height:var(--large-height);width:var(--large-width)}50%{height:calc(var(--small-height)*.94);width:calc(var(--small-width)*.94)}}.hover\\:\\[--scale\\:1\\.05\\]:hover{--scale:1.05}.\\[\\&\\>\\*\\]\\:duration-200>*{transition-duration:.2s}";
styleInject(css_248z);

const getVal = (val) => {
    return typeof val === 'number' ? `${val}px` : val;
};
const LiveIsland = (props) => {
    const { className = '', top = 10, smallClassName = '', smallWidth = 96, smallHeight = 30, largeClassName = '', largeWidth = 400, largeHeight = 180, largeRadius = 36, wrapperClassName = '', triggerType = 'click', initialAnimation = false, onChange, children, } = props;
    const [isHide, setIsHide] = useState(true);
    const hasMount = useRef(false);
    useEffect(() => {
        setIsHide(false);
        setTimeout(() => (hasMount.current = true), 10);
    }, []);
    const [isSmall, setIsSmall] = useState(true);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const onOpen = () => {
        var _a, _b;
        (_a = navigator.vibrate) === null || _a === void 0 ? void 0 : _a.call(navigator, 200);
        setIsSmall(false);
        (_b = onChangeRef.current) === null || _b === void 0 ? void 0 : _b.call(onChangeRef, true);
    };
    const onClose = () => {
        var _a;
        setIsSmall(true);
        (_a = onChangeRef.current) === null || _a === void 0 ? void 0 : _a.call(onChangeRef, false);
    };
    const isClickType = triggerType === 'click';
    useEffect(() => {
        if (isClickType) {
            const onScroll = () => onClose();
            window.addEventListener('scroll', onScroll, true);
            return () => {
                window.removeEventListener('scroll', onScroll, true);
            };
        }
    }, [isClickType]);
    return (jsxs("div", { hidden: isHide, className: `live-island-wrapper fixed inset-x-0 top-[--top] z-[9999] ${wrapperClassName}`, style: {
            '--top': getVal(top),
            '--small-width': getVal(smallWidth),
            '--small-height': getVal(smallHeight),
            '--large-width': getVal(largeWidth),
            '--large-height': getVal(largeHeight),
            '--large-radius': getVal(largeRadius),
        }, children: [isClickType && (jsx("div", { className: `live-island-overlay ${isSmall ? '' : 'fixed inset-0'}`, onClick: onClose })), jsx("div", Object.assign({ className: `live-island absolute left-1/2 top-0 h-[--small-height] w-[--small-width] overflow-hidden rounded-[--small-height] bg-black text-white [box-shadow:inset_0_0_0_1.5px_rgb(255_255_255/0.15),0_1px_2px_rgb(0_0_0/0.2)] [transform:translate(-50%)_scale(var(--scale,1))] [&>*]:duration-200 ${className} ${isSmall
                    ? `${smallClassName} cursor-pointer select-none duration-300 hover:[--scale:1.05] ${initialAnimation || hasMount.current
                        ? 'animate-[turn-to-small_0.4s_ease-out_both]'
                        : ''}`
                    : `${largeClassName} animate-[turn-to-large_0.4s_ease-out_both]`}` }, (isClickType
                ? { onClick: onOpen }
                : { onMouseEnter: onOpen, onMouseLeave: onClose }), { children: children === null || children === void 0 ? void 0 : children(isSmall) })), jsx("div", { className: "live-island-camera pointer-events-none absolute left-1/2 top-[calc(var(--small-height)*0.5)] ml-[calc(var(--small-height)*1.14)] aspect-square h-[calc(var(--small-height)*0.24)] rounded-full [background-color:#080928] [background:radial-gradient(#6667ac,transparent_50%)_33.3%_10%/75%_50%_no-repeat,radial-gradient(#454680,transparent_50%)_60%_85%/50%_50%_no-repeat] [box-shadow:inset_0_0_0.25em_#4c4da3] [transform:translate(-50%,-50%)]" })] }));
};

export { LiveIsland as default };

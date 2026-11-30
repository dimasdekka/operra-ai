import * as react_jsx_runtime from 'react/jsx-runtime';
import { ReactNode } from 'react';

type LiveIslandProps = {
    className?: string;
    top?: number | string;
    smallClassName?: string;
    smallWidth?: number | string;
    smallHeight?: number | string;
    largeClassName?: string;
    largeWidth?: number | string;
    largeHeight?: number | string;
    largeRadius?: number | string;
    wrapperClassName?: string;
    triggerType?: 'click' | 'hover';
    initialAnimation?: boolean;
    onChange?: (isSmall: boolean) => void;
    children?: (isSmall: boolean) => ReactNode;
};
declare const LiveIsland: (props: LiveIslandProps) => react_jsx_runtime.JSX.Element;

export { type LiveIslandProps, LiveIsland as default };

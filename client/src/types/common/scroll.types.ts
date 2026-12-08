export type ScrollTarget = HTMLElement | string | null | undefined;

export interface ScrollToElementOptions {
  behavior?: ScrollBehavior;
  extraOffset?: number;
  respectHeader?: boolean;
}

export interface ScrollToTopOptions {
  behavior?: ScrollBehavior;
  target?: ScrollTarget;
  extraOffset?: number;
}

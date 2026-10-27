import React, { forwardRef } from 'react';
import { Text as NativeText, type TextProps } from 'react-native';
import { withoutEmoji } from '../../utils/displayText';

// Filter only presentation text; original message content stays intact for APIs/reports.
export const Text = forwardRef<React.ComponentRef<typeof NativeText>, TextProps>(function AppText(
  { children, accessibilityLabel, ...props }, ref,
) {
  return <NativeText {...props} ref={ref}
    accessibilityLabel={accessibilityLabel === undefined ? undefined : withoutEmoji(accessibilityLabel)}>
    {React.Children.map(children, (child) => typeof child === 'string' ? withoutEmoji(child) : child)}
  </NativeText>;
});

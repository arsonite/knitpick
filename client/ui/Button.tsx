// Buttons sized for a thumb: 44 px high at least. The props follow TeaButton so the views read the same.

// React imports
import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface iButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    active?: boolean;
    align?: 'center' | 'start';
    fullWidth?: boolean;
    icon?: ReactNode;
    /** Only an icon, a square target */
    iconOnly?: boolean;
    /** large: bigger, fill: the whole width */
    size?: 'fill' | 'large' | 'small';
    theme?: 'danger' | 'default' | 'filled';
    variant?: 'borderless';
}

export const Button = ({ active, align, children, className = '', fullWidth, icon, iconOnly, size, theme = 'default', type = 'button', variant, ...rest }: iButtonProps) => {
    const classes = ['btn', `btn--${theme}`];
    if (variant) {
        classes.push('btn--borderless');
    }
    if (size) {
        classes.push(`btn--${size}`);
    }
    if (fullWidth || size === 'fill') {
        classes.push('btn--full');
    }
    if (iconOnly) {
        classes.push('btn--icon');
    }
    if (active) {
        classes.push('btn--on');
    }
    if (align === 'start') {
        classes.push('btn--start');
    }
    return (
        <button type={type} className={`${classes.join(' ')} ${className}`.trim()} aria-pressed={active} {...rest}>
            {icon}
            {children}
        </button>
    );
};

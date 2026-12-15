// The building blocks of a settings page: a titled group of rows, a row is a label and description with its control

// React imports
import type { ReactNode } from 'react';

export const Group = ({ children, description, title }: { children: ReactNode; description?: string; title?: string }) => (
    <section className='group'>
        {title && <h2 className='group__title'>{title}</h2>}
        {description && <p className='group__text'>{description}</p>}
        <div className='group__rows'>{children}</div>
    </section>
);

interface iRowProps {
    children?: ReactNode;
    description?: string;
    label: string;
    /** The control goes under the text, over the whole width (a field, a list) */
    stacked?: boolean;
}

export const Row = ({ children, description, label, stacked }: iRowProps) => (
    <div className={`row ${stacked ? 'row--stacked' : ''}`}>
        <div className='row__text'>
            <b>{label}</b>
            {description && <small>{description}</small>}
        </div>
        {children && <div className='row__control'>{children}</div>}
    </div>
);

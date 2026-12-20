import React from 'react';
import { IconChevronDown, IconInfo } from './ui/Icons';

/** The Help button's attributes, shared by the menu's trigger and the light button drawn before it loads. */
export const HELP_BUTTON = {
    attrs: {
        'data-tour': 'tour-help',
        'data-testid': 'help-menu-button',
        title: 'Help: the student guide and a guided tour',
    },
} as const;

/** What the Help button shows, before and after the menu has loaded. */
export const HelpButtonFace: React.FC = () => (
    <>
        <IconInfo size={14} className="text-amber-400" aria-hidden="true" />
        <span>Help</span>
        <IconChevronDown size={12} className="text-gray-400" aria-hidden="true" />
    </>
);

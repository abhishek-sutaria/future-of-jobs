import React from 'react';
import { IconHelpCircle } from './ui/Icons';

/** The Help button's attributes, shared by the menu's trigger and the light button drawn before it loads. */
export const HELP_BUTTON = {
    attrs: {
        'data-tour': 'tour-help',
        'data-testid': 'help-menu-button',
        title: 'Help: the student guide and a guided tour',
    },
} as const;

/** What the Help button shows, before and after the menu has loaded: an icon in the dock, named "Help". */
export const HelpButtonFace: React.FC = () => (
    <>
        <IconHelpCircle size={16} aria-hidden="true" />
        <span className="sr-only">Help</span>
    </>
);

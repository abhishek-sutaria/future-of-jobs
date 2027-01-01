import React from 'react';
import type { CourseLink } from '../utils/analysis';
import { directCourseHref } from '../utils/courseLink';
import { IconExternalLink } from './ui/Icons';
import { LinkButton } from './kit/LinkButton';

const ExternalIcon = ({ className }: { className?: string }) => <IconExternalLink className={className} aria-hidden="true" />;

/**
 * "Open course" under a recommended course: the course's own page, which the
 * server checked (shared/courseLinks). Opens in a new tab. Shows nothing for a
 * course with no checked link, so its name stays plain text; that includes a
 * search link kept in an older saved answer (utils/courseLink). The link is
 * the kit's BoardUI Link Button.
 */
export const CourseLinkButton: React.FC<{ link?: CourseLink; courseTitle: string; className?: string }> = ({ link, courseTitle, className = '' }) => {
    const href = directCourseHref(link);
    if (!href) return null;
    return (
        <LinkButton
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="course-link"
            aria-label={`Open course: ${courseTitle} (opens in a new tab)`}
            size="xs"
            leadingIcon={ExternalIcon}
            className={`print:hidden ${className}`}
        >
            Open course
        </LinkButton>
    );
};

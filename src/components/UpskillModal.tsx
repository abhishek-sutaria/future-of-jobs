import React from 'react';
import { getClaudeUserFriendlyMessage } from '../utils/claude';
import { Modal } from './ui/Modal';
import { IconAward, IconInfo, IconBook } from './ui/Icons';
import { Skeleton, SkeletonText } from './ui/Skeleton';
import type { UpskillCoursesResult, UpskillMode } from '../utils/analysis';
import { useUserStore } from '../userStore';
import { toast } from './ui/Toast';
import { CourseLinkButton } from './CourseLinkButton';
import { Reveal } from './panel/PanelKit';

interface UpskillModalProps {
    isOpen: boolean;
    onClose: () => void;
    jobId: string;
    /** The role's title as the panel shows it (Kelley title or BLS title). */
    jobTitle: string;
    taskName: string;
    /** Which column launched this — decides the strategy, and the prompt. */
    mode: UpskillMode;
    /** This task's automation exposure, 0-100. Sent to the model as fact. */
    aiRiskPercent: number;
}

export const UpskillModal: React.FC<UpskillModalProps> = ({ isOpen, onClose, jobId, jobTitle, taskName, mode, aiRiskPercent }) => {
    const recordUpskillCompletion = useUserStore((state) => state.recordUpskillCompletion);

    const [courses, setCourses] = React.useState<UpskillCoursesResult | null>(null);
    const [isLoading, setIsLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    React.useEffect(() => {
        if (!isOpen) return;
        let mounted = true;
        setIsLoading(true);
        setCourses(null);
        setError(null);

        // A saved shared answer for this task comes back with no Claude call.
        import('../utils/analysis').then(({ generateUpskillCourses }) =>
            generateUpskillCourses(jobId, jobTitle, taskName, mode, aiRiskPercent)
        ).then(({ result }) => {
            if (mounted) { setCourses(result); setIsLoading(false); }
        }).catch((err: unknown) => {
            if (!mounted) return;
            setIsLoading(false);
            setError(getClaudeUserFriendlyMessage(err));
        });

        return () => { mounted = false; };
    }, [isOpen, jobId, jobTitle, taskName, mode, aiRiskPercent]);

    const handleComplete = () => {
        // Recorded against the user, not the occupation. Completing training
        // says something about this person's readiness; it says nothing about
        // how automatable the task itself is, so no job score moves here.
        void recordUpskillCompletion(jobId, taskName, mode);
        toast.success(
            mode === 'defend'
                ? `Logged. You're building oversight on "${taskName}" — tracked in your dashboard.`
                : `Logged. You're deepening "${taskName}" as a human strength — tracked in your dashboard.`
        );
        onClose();
    };

    const levelColor = (level: string) => {
        if (level === 'Advanced') return 'text-exposure-high bg-exposure-high/10 border-exposure-high/20';
        if (level === 'Intermediate') return 'text-exposure-mid bg-exposure-mid/10 border-exposure-mid/20';
        return 'text-exposure-low bg-exposure-low/10 border-exposure-low/20';
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="" size="md">
            {/* Header */}
            {/* Full-bleed banner: the negative margins must match the modal body's
                own padding (ui/Modal renders it as `overflow-y-auto p-6`, i.e. 24px).
                -mt-14 pulled up 56px against 24px of padding, so 32px of the banner
                was clipped by the scroll container and the text sat flush against the
                cut edge. min-h rather than a fixed h-32 so a long task name (or the
                longer "Defending this task" kicker) grows the banner instead of
                overflowing it. */}
            <div className="min-h-32 bg-gradient-to-br from-accent-deep to-surface-raised relative flex items-end p-6 -mx-6 -mt-6 mb-4">
                <div className="absolute top-4 right-4 text-ink/20 pointer-events-none">
                    <IconAward size={56} />
                </div>
                <div>
                    <p className="text-ink-secondary text-caption-1-bold uppercase tracking-wider mb-1">
                        {mode === 'defend' ? `Defending this task · ${Math.round(aiRiskPercent)}% AI exposure` : 'Building on a human strength'}
                    </p>
                    <h2 className="text-title-2-semibold font-heading text-ink leading-snug pr-16">{taskName}</h2>
                </div>
            </div>

            <div className="space-y-5">
                {/* The strategy, stated before the courses — without it, training on a
                    high-risk task reads as "learn the thing AI is about to do". */}
                <p className="text-body-medium text-ink-secondary leading-relaxed">
                    {mode === 'defend'
                        ? "Current GenAI is capable of much of this task (capability, not guaranteed adoption), so the goal isn't to do it faster by hand. Move into the part that lasts: directing the output, catching where it fails, and owning the judgment calls models can't."
                        : 'This task is rated as resisting automation relative to others here. These courses deepen it from something you can do into something that sets you apart.'}
                </p>

                {/* Course list */}
                <div>
                    <p className="text-caption-2-semibold text-ink-muted uppercase tracking-widest mb-3 flex items-center gap-1.5">
                        <IconBook size={11} /> Courses & Certifications
                    </p>

                    {isLoading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="bg-surface-tint border border-glass-edge rounded-xl p-4 space-y-2">
                                    <Skeleton className="h-4 w-3/4" />
                                    <SkeletonText lines={1} />
                                </div>
                            ))}
                        </div>
                    ) : courses && courses.courses.length === 0 ? (
                        // Only an older saved answer can have no course (every new one needs at least one).
                        <p className="text-caption-1-regular text-ink-muted italic" role="status" data-testid="no-courses">
                            No course for this task could be found on a course provider's site, so none is suggested.
                        </p>
                    ) : courses ? (
                        <Reveal className="space-y-3">
                            {courses.courses.map((course, i) => (
                                // Only the link button opens anything, and only a server-checked course page; a course with no such link is just its name.
                                <div
                                    key={i}
                                    className="bg-surface-tint border border-glass-edge rounded-xl p-4"
                                >
                                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-body-bold text-ink-secondary leading-snug">
                                                {course.title}
                                            </h4>
                                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                                <span className="text-caption-1-regular text-ink-muted">{course.provider}</span>
                                                <span className="text-ink-muted text-caption-1-regular">·</span>
                                                <span className="text-caption-1-regular text-ink-muted">{course.duration}</span>
                                                <span className={`px-1.5 py-0.5 rounded text-caption-2-semibold border ${levelColor(course.level)}`}>
                                                    {course.level}
                                                </span>
                                            </div>
                                        </div>
                                        <CourseLinkButton link={course.link} courseTitle={course.title} className="self-start sm:shrink-0" />
                                    </div>
                                </div>
                            ))}
                            {courses.whyTheseCourses && (
                                <p className="text-caption-2-regular text-ink-muted italic px-1">{courses.whyTheseCourses}</p>
                            )}
                        </Reveal>
                    ) : (
                        <p className="text-caption-1-regular text-ink-muted italic" role="status">{error ?? 'Could not load courses. Try again later.'}</p>
                    )}
                </div>

                {/* Impact notice */}
                <div className="bg-accent-soft border border-glass-edge-accent rounded-lg p-3">
                    <p className="text-caption-1-regular text-accent-ink flex items-start gap-2">
                        <IconInfo size={14} className="shrink-0 mt-0.5" />
                        <span>
                            Marking this complete records it against <strong>your</strong> profile and adds it
                            to your dashboard's training log. The role's own AI Exposure scores stay as measured —
                            they describe the occupation, not your progress against it.
                        </span>
                    </p>
                </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-glass-edge">
                <button
                    onClick={onClose}
                    className="px-4 py-2 rounded-lg text-body-medium text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors motion-reduce:transition-none min-h-[44px]"
                >
                    Cancel
                </button>
                <button
                    onClick={handleComplete}
                    disabled={isLoading || !courses?.courses?.length}
                    title={!courses?.courses?.length && !isLoading ? 'Load courses before completing training' : undefined}
                    className="px-6 py-2 rounded-lg bg-accent hover:bg-accent-deep disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-accent text-on-accent text-body-bold transition-colors motion-reduce:transition-none min-h-[44px]"
                >
                    Complete Training
                </button>
            </div>
        </Modal>
    );
};

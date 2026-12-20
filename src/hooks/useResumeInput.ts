import { useCallback, useState } from 'react';
import { toast } from '../components/ui/Toast';
import { looksBinary, isWordDoc } from '../utils/fileText';

/**
 * pdf.js is loaded on the first PDF upload, not with the app: it is large and
 * only My Skills and Startup Ideas use it.
 */
async function loadPdfJs() {
    const [pdfjsLib, worker] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjsLib;
}

interface UseResumeInputResult {
    resumeText: string;
    setResumeText: (value: string) => void;
    /** Reads one file, from the picker or a drop: same checks and messages for both. */
    handleFile: (file: File) => Promise<void>;
    handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
    isParsing: boolean;
}

/**
 * Shared resume/CV ingestion for the My Skills and Startup Ideas modals.
 * Handles PDF extraction (pdf.js), plain-text files, and rejects unsupported
 * binary formats (Word/Pages/RTF) with a clear, non-cryptic message.
 */
export function useResumeInput(): UseResumeInputResult {
    const [resumeText, setResumeText] = useState('');
    const [isParsing, setIsParsing] = useState(false);

    // One path for every way a file arrives (the file picker, a drop on the
    // upload area): the same checks, messages and parsers.
    const handleFile = useCallback(async (file: File) => {

        if (isWordDoc(file)) {
            toast.error('Word/Pages files aren\u2019t supported. Export your CV as PDF, or paste the text below.');
            return;
        }

        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
            setIsParsing(true);
            try {
                const [arrayBuffer, pdfjsLib] = await Promise.all([file.arrayBuffer(), loadPdfJs()]);
                const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
                let fullText = '';
                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const textContent = await page.getTextContent();
                    const pageText = textContent.items.map((item) => ('str' in item ? item.str : '')).join(' ');
                    fullText += pageText + '\n';
                }
                if (fullText.trim().length < 20) {
                    toast.error('This PDF has no selectable text (it may be scanned). Paste your CV text below instead.');
                    return;
                }
                setResumeText(fullText);
                toast.success('Resume extracted successfully');
            } catch {
                toast.error('Failed to parse PDF. Try pasting text manually.');
            } finally {
                setIsParsing(false);
            }
            return;
        }

        setIsParsing(true);
        const reader = new FileReader();
        reader.onload = (event) => {
            setIsParsing(false);
            const text = (event.target?.result as string) ?? '';
            if (looksBinary(text)) {
                toast.error('That file isn\u2019t plain text. Upload a PDF or paste your CV text below.');
                return;
            }
            setResumeText(text);
            toast.success('File loaded');
        };
        reader.onerror = () => {
            setIsParsing(false);
            toast.error('Failed to read file');
        };
        reader.readAsText(file);
    }, []);

    const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        // Clear the input so re-selecting the same file still fires onChange.
        e.target.value = '';
        if (!file) return;
        await handleFile(file);
    }, [handleFile]);

    return { resumeText, setResumeText, handleFile, handleFileUpload, isParsing };
}

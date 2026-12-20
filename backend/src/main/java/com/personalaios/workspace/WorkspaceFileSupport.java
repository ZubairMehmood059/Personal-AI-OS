package com.personalaios.workspace;

import com.personalaios.common.ApiException;
import org.springframework.http.HttpStatus;

import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Enumeration;
import java.util.Locale;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/** Server-side filename sanitization and content-based file type detection. */
final class WorkspaceFileSupport {

    private static final Set<String> ALLOWED_CATEGORIES = Set.of("PDF", "NOTES", "SLIDES", "SHEETS");

    private static final DetectedFile PDF =
            new DetectedFile("application/pdf", "pdf", "PDF");
    private static final DetectedFile RTF =
            new DetectedFile("application/rtf", "rtf", "NOTES");
    private static final DetectedFile DOCX =
            new DetectedFile("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx", "NOTES");
    private static final DetectedFile ODT =
            new DetectedFile("application/vnd.oasis.opendocument.text", "odt", "NOTES");
    private static final DetectedFile PPTX =
            new DetectedFile("application/vnd.openxmlformats-officedocument.presentationml.presentation", "pptx", "SLIDES");
    private static final DetectedFile ODP =
            new DetectedFile("application/vnd.oasis.opendocument.presentation", "odp", "SLIDES");
    private static final DetectedFile XLSX =
            new DetectedFile("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx", "SHEETS");
    private static final DetectedFile ODS =
            new DetectedFile("application/vnd.oasis.opendocument.spreadsheet", "ods", "SHEETS");
    private static final DetectedFile CSV =
            new DetectedFile("text/csv", "csv", "SHEETS");
    private static final DetectedFile TEXT =
            new DetectedFile("text/plain", "txt", "NOTES");
    private static final DetectedFile MARKDOWN =
            new DetectedFile("text/markdown", "md", "NOTES");

    record DetectedFile(String mimeType, String canonicalExtension, String category) {
    }

    private WorkspaceFileSupport() {
    }

    static String sanitizeFileName(String original) {
        if (original == null || original.isBlank()) {
            throw invalidFileName();
        }
        String name = original;
        int slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'));
        if (slash >= 0) {
            name = name.substring(slash + 1);
        }
        name = name.replaceAll("[\\p{Cntrl}<>:\"|?*]", "_");
        name = name.replaceAll("\\s+", " ").trim();
        while (name.startsWith(".")) {
            name = name.substring(1);
        }
        while (name.endsWith(".") || name.endsWith(" ")) {
            name = name.substring(0, name.length() - 1);
        }
        if (name.isEmpty() || name.equals(".") || name.equals("..")) {
            throw invalidFileName();
        }
        return boundLength(name, 255);
    }

    static DetectedFile detect(Path file, String sanitizedFileName) throws IOException {
        byte[] head = readHead(file, 16);
        if (startsWith(head, "%PDF-".getBytes(StandardCharsets.US_ASCII))) {
            return PDF;
        }
        if (startsWith(head, "{\\rtf".getBytes(StandardCharsets.US_ASCII))) {
            return RTF;
        }
        if (head.length >= 4 && head[0] == 'P' && head[1] == 'K'
                && ((head[2] == 3 && head[3] == 4)
                || (head[2] == 5 && head[3] == 6)
                || (head[2] == 7 && head[3] == 8))) {
            return detectZip(file);
        }
        if (isUtf8Text(file)) {
            String hint = extensionOf(sanitizedFileName).toLowerCase(Locale.ROOT);
            switch (hint) {
                case "txt":
                    return TEXT;
                case "md":
                case "markdown":
                    return MARKDOWN;
                case "csv":
                    return CSV;
                default:
                    break;
            }
        }
        throw unsupportedFileType();
    }

    static String canonicalFileName(String sanitizedFileName, DetectedFile detected) {
        String base = stripFileExtension(sanitizedFileName);
        if (base.isBlank()) base = "document";
        return boundLength(base + "." + detected.canonicalExtension(), 255);
    }

    static String deriveTitle(String canonicalFileName) {
        String base = stripFileExtension(canonicalFileName).trim();
        if (base.isEmpty()) base = "Untitled document";
        return base.length() > 240 ? base.substring(0, 240).trim() : base;
    }

    static String normalizeCategory(String requested, DetectedFile detected) {
        if (requested == null || requested.isBlank()) {
            return detected.category();
        }
        String normalized = requested.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_CATEGORIES.contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                    "Category must be one of PDF, NOTES, SLIDES, SHEETS");
        }
        return normalized;
    }

    static String withDuplicateSuffix(String fileName, int sequence) {
        String suffix = " (" + sequence + ")";
        int dot = fileName.lastIndexOf('.');
        String base = dot > 0 ? fileName.substring(0, dot) : fileName;
        String extension = dot > 0 ? fileName.substring(dot) : "";
        int available = 255 - suffix.length() - extension.length();
        if (available < 1) {
            extension = "";
            available = 255 - suffix.length();
        }
        if (base.length() > available) {
            base = base.substring(0, available).trim();
        }
        if (base.isEmpty()) base = "document";
        return base + suffix + extension;
    }

    static String formatFileSize(long bytes) {
        if (bytes < 1024) return bytes + " B";
        double kb = bytes / 1024.0;
        if (kb < 1024) {
            return (kb >= 10 ? String.valueOf(Math.round(kb)) : oneDecimal(kb)) + " KB";
        }
        double mb = kb / 1024.0;
        if (mb < 1024) {
            return oneDecimal(mb) + " MB";
        }
        return oneDecimal(mb / 1024.0) + " GB";
    }

    private static String oneDecimal(double value) {
        double rounded = Math.round(value * 10.0) / 10.0;
        if (rounded == Math.rint(rounded)) {
            return String.valueOf((long) rounded);
        }
        return String.valueOf(rounded);
    }

    private static DetectedFile detectZip(Path file) {
        boolean hasContentTypes = false;
        boolean word = false;
        boolean excel = false;
        boolean powerpoint = false;
        String odfMime = null;
        try (ZipFile zip = new ZipFile(file.toFile())) {
            Enumeration<? extends ZipEntry> entries = zip.entries();
            int inspected = 0;
            while (entries.hasMoreElements() && inspected++ < 20000) {
                ZipEntry entry = entries.nextElement();
                String name = entry.getName();
                if ("[Content_Types].xml".equals(name)) hasContentTypes = true;
                if (name.startsWith("word/")) word = true;
                if (name.startsWith("xl/")) excel = true;
                if (name.startsWith("ppt/")) powerpoint = true;
                if ("mimetype".equals(name) && !entry.isDirectory()) {
                    try (var in = zip.getInputStream(entry)) {
                        byte[] bytes = in.readNBytes(128);
                        odfMime = new String(bytes, StandardCharsets.UTF_8).trim();
                    }
                }
            }
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_FILE_TYPE",
                    "Unsupported or corrupt file type.");
        }
        if (odfMime != null) {
            switch (odfMime) {
                case "application/vnd.oasis.opendocument.text":
                    return ODT;
                case "application/vnd.oasis.opendocument.presentation":
                    return ODP;
                case "application/vnd.oasis.opendocument.spreadsheet":
                    return ODS;
                default:
                    break;
            }
        }
        if (hasContentTypes) {
            if (word) return DOCX;
            if (excel) return XLSX;
            if (powerpoint) return PPTX;
        }
        throw unsupportedFileType();
    }

    private static boolean isUtf8Text(Path file) throws IOException {
        var decoder = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT);
        try (Reader reader = new InputStreamReader(Files.newInputStream(file), decoder)) {
            char[] buffer = new char[8192];
            int read;
            while ((read = reader.read(buffer)) != -1) {
                for (int i = 0; i < read; i++) {
                    char c = buffer[i];
                    if (c == '\u0000' || c == '\u007F'
                            || (c >= '\u0080' && c <= '\u009F')
                            || (c < 0x20 && c != '\n' && c != '\r' && c != '\t' && c != '\f')) {
                        return false;
                    }
                }
            }
            return true;
        } catch (CharacterCodingException e) {
            return false;
        }
    }

    private static byte[] readHead(Path file, int max) throws IOException {
        try (var in = Files.newInputStream(file)) {
            return in.readNBytes(max);
        }
    }

    private static boolean startsWith(byte[] data, byte[] prefix) {
        if (data.length < prefix.length) return false;
        for (int i = 0; i < prefix.length; i++) {
            if (data[i] != prefix[i]) return false;
        }
        return true;
    }

    private static String extensionOf(String fileName) {
        int dot = fileName.lastIndexOf('.');
        if (dot <= 0 || dot == fileName.length() - 1) return "";
        return fileName.substring(dot + 1);
    }

    private static String stripFileExtension(String fileName) {
        int dot = fileName.lastIndexOf('.');
        if (dot <= 0) return fileName;
        return fileName.substring(0, dot);
    }

    private static String boundLength(String name, int max) {
        if (name.length() <= max) return name;
        int dot = name.lastIndexOf('.');
        String extension = dot > 0 && name.length() - dot <= 21 ? name.substring(dot) : "";
        String base = extension.isEmpty() ? name : name.substring(0, dot);
        int available = Math.max(1, max - extension.length());
        String truncated = base.substring(0, Math.min(base.length(), available)).trim();
        while (truncated.endsWith(".")) {
            truncated = truncated.substring(0, truncated.length() - 1);
        }
        if (truncated.isEmpty()) truncated = "document";
        return truncated + extension;
    }

    private static ApiException invalidFileName() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FILE_NAME",
                "A readable file name is required.");
    }

    private static ApiException unsupportedFileType() {
        return new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_FILE_TYPE",
                "Unsupported file type. Workspace accepts PDF, text/markdown/CSV, RTF, office documents, slides and spreadsheets.");
    }
}

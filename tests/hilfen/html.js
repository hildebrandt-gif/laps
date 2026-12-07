// HTML-Helfer für Tests: eine HTML-Datei als Dokument lesen (jsdom, wie beim Treiber für App 2.1).
import { JSDOM } from 'jsdom';

/** Das Dokument zu einem HTML-Text */
export const dokument = html => new JSDOM(html).window.document;

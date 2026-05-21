import { Injectable, inject } from '@angular/core';
import { BookmarkService, Bookmark } from './bookmark.service';
import { AnnotationService, Annotation } from './annotation.service';

export interface SyncData {
    meta: {
        version: number;
        createdAt: number;
        userID: string;
    };
    bookmarks: Bookmark[];
    annotations: Annotation[];
}

export type ImportStrategy = 'merge' | 'overwrite' | 'keep' | 'fresh';

@Injectable({
    providedIn: 'root'
})
export class SyncService {
    bookmarkService = inject(BookmarkService);
    annotationService = inject(AnnotationService);

    constructor() {}

    private getClientID(): string {
        let clientId = localStorage.getItem('darsulquran_client_id');
        if (!clientId) {
            clientId = typeof crypto !== 'undefined' && crypto.randomUUID 
                ? crypto.randomUUID() 
                : Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
            localStorage.setItem('darsulquran_client_id', clientId);
        }
        return clientId;
    }

    async exportData(filename?: string) {
        const data: SyncData = {
            meta: {
                version: 1,
                createdAt: Date.now(),
                userID: this.getClientID()
            },
            bookmarks: this.bookmarkService.bookmarks(),
            annotations: this.annotationService.annotations()
        };

        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });

        if ((window as any).showSaveFilePicker) {
            try {
                const handle = await (window as any).showSaveFilePicker({
                    suggestedName: filename || `quran-data-export-${new Date().toISOString().split('T')[0]}.json`,
                    types: [{
                        description: 'JSON Files',
                        accept: { 'application/json': ['.json'] },
                    }],
                });
                const writable = await handle.createWritable();
                await writable.write(blob);
                await writable.close();
            } catch (err: any) {
                // User cancelled or unsupported, fallback to traditional download
                if (err.name !== 'AbortError') {
                    this.downloadBlob(blob, filename || 'quran-data-export.json');
                }
            }
        } else {
            this.downloadBlob(blob, filename || 'quran-data-export.json');
        }
    }

    private downloadBlob(blob: Blob, filename: string) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    parseImportFile(file: File): Promise<SyncData> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const result = e.target?.result as string;
                    const parsed = JSON.parse(result);
                    if (!parsed.meta || !parsed.bookmarks || !parsed.annotations) {
                        reject(new Error("Invalid file format."));
                        return;
                    }
                    resolve(parsed as SyncData);
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = () => reject(new Error("Failed to read file"));
            reader.readAsText(file);
        });
    }

    applyImport(data: SyncData, strategy: ImportStrategy) {
        if (strategy === 'fresh') {
            this.bookmarkService.bookmarks.set([...data.bookmarks]);
            this.annotationService.annotations.set([...data.annotations]);
            return;
        }

        const currentBookmarks = this.bookmarkService.bookmarks();
        const currentAnnotations = this.annotationService.annotations();

        const newBookmarks = this.mergeItems(currentBookmarks, data.bookmarks, strategy);
        const newAnnotations = this.mergeItems(currentAnnotations, data.annotations, strategy);

        this.bookmarkService.bookmarks.set(newBookmarks);
        this.annotationService.annotations.set(newAnnotations);
    }

    private mergeItems<T extends { id: string, modifiedAt?: number }>(currentItems: T[], importedItems: T[], strategy: ImportStrategy): T[] {
        const itemMap = new Map<string, T>();

        for (const item of currentItems) {
            itemMap.set(item.id, item);
        }

        for (const imported of importedItems) {
            const existing = itemMap.get(imported.id);
            if (!existing) {
                // New item, always add
                itemMap.set(imported.id, imported);
            } else {
                // Conflict
                if (strategy === 'overwrite') {
                    itemMap.set(imported.id, imported);
                } else if (strategy === 'keep') {
                    // Do nothing, keep existing
                } else if (strategy === 'merge') {
                    // Compare modifiedAt timestamps. Use existing if imported lacks it.
                    const existingMod = existing.modifiedAt || 0;
                    const importedMod = imported.modifiedAt || 0;
                    if (importedMod > existingMod) {
                        itemMap.set(imported.id, imported);
                    }
                }
            }
        }

        return Array.from(itemMap.values());
    }

    resetData() {
        this.bookmarkService.bookmarks.set([]);
        this.annotationService.annotations.set([]);
    }
}

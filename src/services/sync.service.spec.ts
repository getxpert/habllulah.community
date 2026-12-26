import { TestBed } from '@angular/core/testing';
import { SyncService, SyncData } from './sync.service';
import { BookmarkService, Bookmark } from './bookmark.service';
import { AnnotationService } from './annotation.service';

function bookmark(id: string, modifiedAt: number, title = id): Bookmark {
  return { id, surahIndex: 0, ayahIndex: 0, timestamp: 0, createdAt: 0, modifiedAt, title };
}

function exportFile(bookmarks: Bookmark[]): SyncData {
  return { meta: { version: 1, createdAt: 0, userID: 'test' }, bookmarks, annotations: [] };
}

describe('SyncService', () => {
  let sync: SyncService;
  let bookmarks: BookmarkService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    sync = TestBed.inject(SyncService);
    bookmarks = TestBed.inject(BookmarkService);
    TestBed.inject(AnnotationService);
    bookmarks.bookmarks.set([bookmark('a', 10, 'local A'), bookmark('b', 10, 'local B')]);
  });

  const titles = () => bookmarks.bookmarks().map(b => `${b.id}:${b.title}`).sort();

  it('merge keeps the newer copy of each item and adds new ones', () => {
    sync.applyImport(exportFile([bookmark('a', 20, 'imported A'), bookmark('b', 5, 'old B'), bookmark('c', 1)]), 'merge');
    expect(titles()).toEqual(['a:imported A', 'b:local B', 'c:c']);
  });

  it('overwrite replaces conflicting items with the imported copy', () => {
    sync.applyImport(exportFile([bookmark('b', 5, 'old B')]), 'overwrite');
    expect(titles()).toEqual(['a:local A', 'b:old B']);
  });

  it('keep leaves conflicting local items untouched', () => {
    sync.applyImport(exportFile([bookmark('a', 99, 'imported A'), bookmark('c', 1)]), 'keep');
    expect(titles()).toEqual(['a:local A', 'b:local B', 'c:c']);
  });

  it('fresh replaces everything with the imported data', () => {
    sync.applyImport(exportFile([bookmark('c', 1)]), 'fresh');
    expect(titles()).toEqual(['c:c']);
  });

  it('rejects files without the expected sections', async () => {
    const file = new File([JSON.stringify({ bookmarks: [] })], 'bad.json');
    await expect(sync.parseImportFile(file)).rejects.toThrow('Invalid file format.');
  });
});

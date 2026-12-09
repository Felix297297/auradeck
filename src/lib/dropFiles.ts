/**
 * Recursively extracts all File objects from a DragEvent's DataTransfer,
 * supporting dragged folders (including nested subfolders) as well as individual files.
 */
export async function extractFilesFromDataTransfer(dataTransfer: DataTransfer): Promise<File[]> {
  const items = Array.from(dataTransfer.items || []);
  const entries: FileSystemEntry[] = [];

  for (const item of items) {
    if (item.kind !== 'file') continue;
    const entry = item.webkitGetAsEntry?.();
    if (entry) {
      entries.push(entry);
    }
  }

  // Fallback if webkitGetAsEntry is unavailable
  if (entries.length === 0) {
    return Array.from(dataTransfer.files || []);
  }

  const collected: File[] = [];

  const readFileEntry = (fileEntry: FileSystemFileEntry): Promise<File | null> =>
    new Promise((resolve) => {
      fileEntry.file(
        (file) => resolve(file),
        () => resolve(null)
      );
    });

  const readDirectoryEntries = (dirEntry: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> =>
    new Promise((resolve) => {
      const reader = dirEntry.createReader();
      const all: FileSystemEntry[] = [];

      const readBatch = () => {
        reader.readEntries(
          (batch) => {
            if (batch.length === 0) {
              resolve(all);
            } else {
              all.push(...batch);
              readBatch();
            }
          },
          () => resolve(all)
        );
      };

      readBatch();
    });

  const walk = async (entry: FileSystemEntry) => {
    if (entry.isFile) {
      const file = await readFileEntry(entry as FileSystemFileEntry);
      if (file) collected.push(file);
    } else if (entry.isDirectory) {
      const children = await readDirectoryEntries(entry as FileSystemDirectoryEntry);
      for (const child of children) {
        await walk(child);
      }
    }
  };

  for (const entry of entries) {
    await walk(entry);
  }

  return collected;
}

/**
 * Save value as json file
 */
export function downloadAsJson({filename, value}: { filename: string, value: unknown }): void {
  // assert required globals
  if (!URL || !Blob || !document || !JSON) {
    return;
  }

  const serialized = JSON.stringify(value, null, 2);

  if (serialized === undefined) {
    throw new Error('Cannot serialize to json');
  }

  const blob = new Blob([serialized], {type: 'application/json'});
  const url = URL.createObjectURL(blob);

  const ancorElm = document.createElement('a');
  ancorElm.href = url;
  ancorElm.download = filename.endsWith('.json')
    ? filename
    : `${filename}.json`;
  ancorElm.click();

  URL.revokeObjectURL(url);
}
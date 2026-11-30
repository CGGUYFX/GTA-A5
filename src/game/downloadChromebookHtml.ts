import chromebookOfflineHtml from './chromebookOffline.html?raw';

export const IS_OFFLINE_STANDALONE = false;

export function downloadChromebookHtml(): void {
  const blob = new Blob([chromebookOfflineHtml], {
    type: 'text/html;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'gta-a5-chromebook.html';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

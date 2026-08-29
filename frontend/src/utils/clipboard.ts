import { ElMessage } from 'element-plus';

/**
 * Universal copy to clipboard supporting both HTTPS and HTTP (insecure contexts)
 */
export async function copyText(text: string, successMsg = '已复制到剪贴板'): Promise<boolean> {
  if (!text) return false;

  let success = false;

  // 1. Try modern navigator.clipboard if in secure context
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      success = true;
    } catch {
      success = fallbackCopy(text);
    }
  } else {
    // 2. Fallback to textarea execCommand for HTTP IP access
    success = fallbackCopy(text);
  }

  if (success) {
    ElMessage.success(successMsg);
  } else {
    ElMessage.info('复制失败，请手动选择复制');
  }

  return success;
}

function fallbackCopy(text: string): boolean {
  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.top = '-9999px';
    textArea.style.left = '-9999px';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    return successful;
  } catch (err) {
    console.warn('Fallback copy failed:', err);
    return false;
  }
}

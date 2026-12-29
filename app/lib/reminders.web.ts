// Browsers cannot keep a daily local reminder, so the web app does not offer one.
export const canRemind = false;
export async function setReminder(_time: string | null, _title: string, _body: string): Promise<boolean> { return true; }

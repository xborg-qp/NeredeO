// Sade: Cihaz arıza panelinin tetikleyici metnini, klavye kararlarını ve kapalı/açık HTML'ini doğrular.
// Teknik: Saf yardımcılar doğrudan test edilir; tetikleyici ve dialog renderToStaticMarkup ile gerçek HTML üzerinden incelenir.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DeviceIssuePanel, {
  DeviceIssuePanelDialog,
  issueDialogKeyAction,
  issueTriggerLabel,
} from "./DeviceIssuePanel";

const props = {
  action: (async () => {}) as (formData: FormData) => Promise<void>,
  submitLabel: "Arıza Ekle",
  statusOptions: [
    { value: "OPEN", label: "Açık" },
    { value: "IN_PROGRESS", label: "Devam Ediyor" },
  ],
};

describe("cihaz arıza paneli", () => {
  it("Arıza Ekle tetikleyicisine ok işareti ekler", () => {
    expect(issueTriggerLabel("Arıza Ekle")).toBe("Arıza Ekle →");
  });

  it("Arıza Bildir tetikleyicisine ok işareti ekler", () => {
    expect(issueTriggerLabel("Arıza Bildir")).toBe("Arıza Bildir →");
  });

  it("Escape ve Tab uçları için doğru klavye kararını verir", () => {
    const first = { id: "first" };
    const last = { id: "last" };

    expect(issueDialogKeyAction("Escape", false, null, first, last)).toBe("close");
    expect(issueDialogKeyAction("Tab", false, last, first, last)).toBe("first");
    expect(issueDialogKeyAction("Tab", true, first, first, last)).toBe("last");
    expect(issueDialogKeyAction("Tab", false, first, first, last)).toBeNull();
    expect(issueDialogKeyAction("Enter", false, first, first, last)).toBeNull();
  });

  it("kapalı durumda yalnızca tetikleyiciyi prerender eder", () => {
    const html = renderToStaticMarkup(createElement(DeviceIssuePanel, props));

    expect(html).toContain("Arıza Ekle →");
    expect(html).toContain('type="button"');
    expect(html).not.toContain('name="title"');
    expect(html).not.toContain('role="dialog"');
  });

  it("açık dialog gerçek formu ve durum seçeneklerini render eder", () => {
    const html = renderToStaticMarkup(
      createElement(DeviceIssuePanelDialog, {
        ...props,
        onClose: () => {},
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-label="Arıza Ekle"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain("bg-black/30");
    expect(html).toContain('name="title"');
    expect(html).toContain('name="description"');
    expect(html).toContain('name="status"');
    expect(html).toContain('<option value="OPEN">Açık</option>');
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Arıza Ekle<\/button>/);
    expect(html).toContain("Kapat");
    expect(html).not.toContain("href=\"#\"");
  });

  it("açıklama alanı opsiyonel olduğu için required taşımaz", () => {
    const html = renderToStaticMarkup(
      createElement(DeviceIssuePanelDialog, {
        ...props,
        onClose: () => {},
      })
    );
    const descriptionTag = html.match(/<textarea\b[^>]*name="description"[^>]*>/)?.[0] ?? "";

    expect(descriptionTag).toMatch(/^<textarea\b/);
    expect(descriptionTag).not.toMatch(/\brequired\b/);
    expect(descriptionTag).toContain('placeholder="Açıklama (opsiyonel)"');
  });
});

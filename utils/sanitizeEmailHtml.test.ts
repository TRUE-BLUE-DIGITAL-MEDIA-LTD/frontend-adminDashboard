// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { sanitizeEmailHtml, sanitizeSpamHtml } from "./sanitizeEmailHtml";

describe("sanitizeEmailHtml", () => {
  it("strips script tags", () => {
    const out = sanitizeEmailHtml('<p>hi</p><script>alert(1)</script>');
    expect(out).toContain("<p>hi</p>");
    expect(out).not.toContain("script");
  });

  it("strips inline event handlers", () => {
    const out = sanitizeEmailHtml('<img src="x" onerror="alert(1)">');
    expect(out).not.toContain("onerror");
  });

  it("strips javascript: urls", () => {
    const out = sanitizeEmailHtml('<a href="javascript:alert(1)">x</a>');
    expect(out).not.toContain("javascript:");
  });

  it("forces links to open in a new window", () => {
    const out = sanitizeEmailHtml('<a href="https://example.com">x</a>');
    expect(out).toContain('target="_blank"');
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).toContain('href="https://example.com"');
  });

  it("overrides an explicit target=_self", () => {
    const out = sanitizeEmailHtml(
      '<a href="https://example.com" target="_self">x</a>',
    );
    expect(out).toContain('target="_blank"');
    expect(out).not.toContain('target="_self"');
  });

  it("keeps normal formatting markup", () => {
    const out = sanitizeEmailHtml(
      '<table><tr><td><b>OTP</b> is <span style="color:red">123456</span></td></tr></table>',
    );
    expect(out).toContain("<b>OTP</b>");
    expect(out).toContain("123456");
  });
});

describe("sanitizeSpamHtml", () => {
  const parse = (html: string) => {
    const box = document.createElement("template");
    box.innerHTML = sanitizeSpamHtml(html);
    return Array.from(box.content.querySelectorAll("*"));
  };

  it("keeps the wording and basic structure", () => {
    expect(
      sanitizeSpamHtml(
        '<h1 style="color:red">Pay now</h1><p>Your <strong>account</strong></p><a href="https://a.example">Update</a>',
      ),
    ).toBe("<h1>Pay now</h1><p>Your <strong>account</strong></p>Update");
  });

  it.each([
    '<img src="https://a.example/p.gif" srcset="https://a.example/2x.gif 2x">',
    '<a href="https://a.example" target="_blank">x</a>',
    '<map><area href="https://a.example"></map>',
    '<form action="https://a.example"><input name="card"><button>Pay</button></form>',
    '<style>p{background:url(https://a.example/p.gif)}</style><p>x</p>',
    '<p style="background:url(https://a.example/p.gif)" class="x" id="y">x</p>',
    '<table background="https://a.example/p.gif"><tr><td background="https://a.example/p.gif">x</td></tr></table>',
    '<p data-src="https://a.example" aria-label="https://a.example">x</p>',
    '<svg><image href="https://a.example/p.gif"/><a xlink:href="https://a.example">x</a></svg>',
    '<video poster="https://a.example/p.gif" src="https://a.example/v"></video>',
    '<iframe src="https://a.example"></iframe><object data="https://a.example"></object>',
    '<link rel="stylesheet" href="https://a.example/c.css"><meta http-equiv="refresh" content="0;url=https://a.example">',
    '<base href="https://a.example/"><p onclick="alert(1)">x</p><script>alert(1)</script>',
  ])("leaves no attribute, image, link, style or form in %s", (html) => {
    for (const element of parse(html)) {
      expect(element.getAttributeNames()).toEqual([]);
      expect(element.localName).not.toMatch(
        /^(img|a|area|form|input|button|style|svg|image|video|iframe|object|link|meta|base|script)$/,
      );
    }
    expect(sanitizeSpamHtml(html)).not.toContain("a.example");
  });
});

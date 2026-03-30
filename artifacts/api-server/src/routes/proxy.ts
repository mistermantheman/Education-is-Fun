import { Router, type IRouter, type Request, type Response } from "express";
import https from "https";
import http from "http";
import zlib from "zlib";

const router: IRouter = Router();

function fetchUrl(url: string): Promise<{ statusCode: number; headers: Record<string, string | string[] | undefined>; body: Buffer; finalUrl: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const isHttps = parsed.protocol === "https:";
    const mod = isHttps ? https : http;

    const options = {
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: "GET",
      rejectUnauthorized: false,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
        "Accept-Encoding": "gzip, deflate",
        "Cache-Control": "no-cache",
      },
    };

    const req = mod.request(options, (res) => {
      const location = res.headers["location"];
      if ((res.statusCode === 301 || res.statusCode === 302 || res.statusCode === 307 || res.statusCode === 308) && location) {
        const redirectUrl = location.startsWith("http") ? location : new URL(location, url).toString();
        fetchUrl(redirectUrl).then(resolve).catch(reject);
        return;
      }

      const chunks: Buffer[] = [];
      const encoding = res.headers["content-encoding"];

      const stream =
        encoding === "gzip"
          ? res.pipe(zlib.createGunzip())
          : encoding === "deflate"
            ? res.pipe(zlib.createInflate())
            : res;

      stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      stream.on("end", () => {
        resolve({
          statusCode: res.statusCode ?? 200,
          headers: res.headers as Record<string, string | string[] | undefined>,
          body: Buffer.concat(chunks),
          finalUrl: url,
        });
      });
      stream.on("error", reject);
    });

    req.on("error", reject);
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error("Request timed out"));
    });
    req.end();
  });
}

router.get("/proxy", async (req: Request, res: Response) => {
  const targetUrl = req.query.url as string;

  if (!targetUrl) {
    res.status(400).json({ error: "Missing url query parameter" });
    return;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    res.status(400).json({ error: "Invalid URL" });
    return;
  }

  try {
    const result = await fetchUrl(parsedUrl.toString());
    const contentType = (result.headers["content-type"] as string) || "";
    const finalUrl = result.finalUrl;

    if (contentType.includes("text/html")) {
      let html = result.body.toString("utf-8");

      const resolveUrl = (href: string): string => {
        if (!href || href.startsWith("data:") || href.startsWith("javascript:") || href.startsWith("mailto:") || href.startsWith("#")) {
          return href;
        }
        try {
          return new URL(href, finalUrl).toString();
        } catch {
          return href;
        }
      };

      const proxyUrl = (url: string): string => {
        const resolved = resolveUrl(url);
        if (!resolved || resolved.startsWith("data:") || resolved.startsWith("javascript:") || resolved.startsWith("mailto:") || resolved.startsWith("#")) {
          return resolved;
        }
        return `/api/proxy?url=${encodeURIComponent(resolved)}`;
      };

      html = html.replace(/<base[^>]*>/gi, "");

      html = html.replace(/href="([^"]*?)"/gi, (_match, url: string) => {
        if (url.startsWith("#") || url.startsWith("javascript:") || url.startsWith("mailto:") || url.startsWith("data:")) return _match;
        return `href="/api/proxy?url=${encodeURIComponent(resolveUrl(url))}"`;
      });

      html = html.replace(/href='([^']*?)'/gi, (_match, url: string) => {
        if (url.startsWith("#") || url.startsWith("javascript:") || url.startsWith("mailto:") || url.startsWith("data:")) return _match;
        return `href='/api/proxy?url=${encodeURIComponent(resolveUrl(url))}'`;
      });

      html = html.replace(/src="([^"]*?)"/gi, (_match, url: string) => {
        if (url.startsWith("data:") || url.startsWith("javascript:")) return _match;
        return `src="${proxyUrl(url)}"`;
      });

      html = html.replace(/src='([^']*?)'/gi, (_match, url: string) => {
        if (url.startsWith("data:") || url.startsWith("javascript:")) return _match;
        return `src='${proxyUrl(url)}'`;
      });

      html = html.replace(/action="([^"]*?)"/gi, (_match, url: string) => {
        if (url.startsWith("#") || url.startsWith("javascript:")) return _match;
        return `action="/api/proxy?url=${encodeURIComponent(resolveUrl(url))}"`;
      });

      const injectedScript = `
<script>
(function() {
  var origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    if (url && !url.startsWith('/api/proxy') && !url.startsWith('data:') && !url.startsWith('blob:')) {
      try {
        var resolved = new URL(url, '${finalUrl}');
        arguments[1] = '/api/proxy?url=' + encodeURIComponent(resolved.toString());
      } catch(e) {}
    }
    return origOpen.apply(this, arguments);
  };

  var origFetch = window.fetch;
  window.fetch = function(resource, opts) {
    if (typeof resource === 'string' && !resource.startsWith('/api/proxy') && !resource.startsWith('data:') && !resource.startsWith('blob:')) {
      try {
        var resolved = new URL(resource, '${finalUrl}');
        resource = '/api/proxy?url=' + encodeURIComponent(resolved.toString());
      } catch(e) {}
    }
    return origFetch.call(this, resource, opts);
  };

  document.addEventListener('click', function(e) {
    var el = e.target.closest('a');
    if (!el) return;
    var href = el.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('mailto:')) return;
    if (href.startsWith('/api/proxy')) return;
    e.preventDefault();
    try {
      var resolved = new URL(href, '${finalUrl}');
      window.parent.postMessage({ type: 'PROXY_NAVIGATE', url: resolved.toString() }, '*');
    } catch(e) {}
  }, true);

  document.addEventListener('submit', function(e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    var action = form.getAttribute('action') || '${finalUrl}';
    if (action.startsWith('/api/proxy')) return;
    e.preventDefault();
    try {
      var resolved = new URL(action, '${finalUrl}');
      window.parent.postMessage({ type: 'PROXY_NAVIGATE', url: resolved.toString() }, '*');
    } catch(e) {}
  }, true);
})();
</script>`;

      html = html.includes("</head>") ? html.replace("</head>", injectedScript + "</head>") : injectedScript + html;

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("X-Proxy-Final-Url", finalUrl);
      res.setHeader("X-Frame-Options", "SAMEORIGIN");
      res.send(html);
    } else {
      res.setHeader("Content-Type", contentType || "application/octet-stream");
      res.setHeader("X-Proxy-Final-Url", result.finalUrl);
      res.send(result.body);
    }
  } catch (err: unknown) {
    req.log.error({ err }, "Proxy fetch error");
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(502).json({ error: "Failed to fetch the requested URL", details: message });
  }
});

export default router;

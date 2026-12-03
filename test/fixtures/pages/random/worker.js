// captured when the worker starts, before any message: a late patch would miss these
var first = Math.random(), started = Date.now(), getBytes = crypto.getRandomValues.bind(crypto);
onmessage = function () { postMessage([first, started, Array.from(getBytes(new Uint8Array(4))).join('.'), Math.random(), new Date().toISOString()].join(' ')); };

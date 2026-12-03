// a worker that starts its own worker from a blob: the inner one must get the clock and the seed too
var inner = new Worker(URL.createObjectURL(new Blob(["var f = Math.random(), s = Date.now(); onmessage = function () { postMessage(f + ' ' + s); };"])));
inner.onmessage = function (e) { postMessage(e.data); };
onmessage = function () { inner.postMessage('go'); };

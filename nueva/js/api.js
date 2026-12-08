/* Cliente del endpoint de la app (Apps Script). Mismo contrato que index.html: {fn,args} → {ok,r|e}. */
export function createApi({ exec, fetchFn = globalThis.fetch?.bind(globalThis) }) {
  async function run(fn, ...args) {
    let res;
    try {
      res = await fetchFn(exec, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ fn, args }), redirect: "follow", cache: "no-store" });
    } catch (e) { throw new Error("NET"); }
    if (!res.ok) throw new Error("NET");
    let o;
    try { o = await res.json(); } catch (e) { throw new Error("NET"); }  /* página HTML de un portal o señal cortada */
    if (o && o.ok) return o.r;
    throw new Error(String((o && o.e) || "ERR"));
  }
  return {
    run,
    login: async pin => JSON.parse(await run("login", pin)),
    getAll: async tok => JSON.parse(await run("getAll", tok)),
    put: (tok, c, id, data, merge) => run("put", tok, c, id, data, merge),
    del: (tok, c, id) => run("del", tok, c, id),
    saveImage: (tok, name, b64) => run("saveImage", tok, name, b64),
    img: (tok, name) => run("img", tok, name),
  };
}

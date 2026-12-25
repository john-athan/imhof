// Read a single Google Saved list. No links are opened. Ignore all note and comment fields.
import { coordinates } from "./places";
import type { Pt } from "./geo";

const bad = (): never => { throw new RangeError(); };
function rows(raw: string, separator: string) {
  const result: string[][] = [];
  let row: string[] = [], cell = "", quoted = false, closed = false;
  for (let i = 0; i <= raw.length; i++) {
    const ch = raw[i] ?? "\n";
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (raw[i+1] === '"') { cell += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (ch === separator || ch === "\n") {
      if (row.length >= 32) bad();
      row.push(cell); cell = ""; closed = false;
      if (ch === "\n") {
        if (row.some(c=>c.trim())) result.push(row);
        if (result.length > 5002) bad();
        row = [];
      }
    } else if (closed) bad();
    else if (ch === '"') { if (cell) bad(); quoted = true; }
    else cell += ch;
  }
  if (quoted) bad();
  return result;
}

function position(link: string): Pt | null {
  let u: URL;
  try { u = new URL(link); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password ||
      !/^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(u.hostname) ||
      (!u.hostname.startsWith("maps.") && !/^\/maps(?:\/|$)/.test(u.pathname))) return null;
  // A path's @lat,lon describes the camera and can be far from the place.
  const exact = [...u.pathname.matchAll(/!3d(-?[\d.]+)!4d(-?[\d.]+)(?=!|\/|$)/g)];
  if (exact.length === 1) return coordinates(exact[0][1] + "," + exact[0][2]);
  if (exact.length || u.searchParams.has("cid") || u.searchParams.has("query_place_id")) return null;
  const queries = [...u.searchParams.getAll("q"), ...u.searchParams.getAll("query")];
  return queries.length === 1 ? coordinates(queries[0]) : null;
}

function parse(raw: string, separator: string) {
  const data = rows(raw, separator);
  if (data[0]?.length === 1) data.shift(); // optional collection description
  const head = data.shift()?.map(c=>c.trim().toLowerCase());
  if (!head || !data.length || data.length > 5000) return bad();
  function column(names: string[]) {
    const indexes = head!.flatMap((key,i)=>names.includes(key) ? [i] : []);
    return indexes.length === 1 ? indexes[0] : bad();
  }
  const title = column(["title","titel"]), url = column(["url","item_content_url"]);
  return data.map(row=>{
    if (row.length !== head.length) return bad();
    const name = row[title].trim().replace(/[\n\t]/g," ");
    const at = position(row[url]);
    return {name, at:at && (at[0] || at[1]) ? at : null};
  });
}

export function savedList(raw: string) {
  const data = raw.replace(/\r\n?/g, "\n");
  try { return parse(data,","); } catch { return parse(data,";"); }
}

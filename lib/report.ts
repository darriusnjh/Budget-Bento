import type {Entry,State} from "./model.ts"

export function byCategory(entries:Entry[],me:string){
  const totals:Record<string,number>={}
  for(const e of entries)if(e.kind==="expense"&&!e.deleted){
    const key=e.draft.category
    totals[key]=(totals[key]||0)+(e.shares[me]||0)
  }
  return totals
}

export function csv(s:State){
  const rows=[["Date","Description","Category","Stop","Outing","Currency","Amount","SGD rate","Rate source","Quote date","Total SGD","My share SGD","I paid SGD","Paid by","Participants","Note"]]
  const names=(ids:string[])=>ids.map(id=>s.members.find(m=>m.id===id)?.name).join(", ")
  const money=(cents=0)=>(cents/100).toFixed(2)
  for(const e of s.entries){
    if(e.deleted)continue
    if(e.kind==="payment"){
      rows.push([e.date,names([e.from])+" to "+names([e.to]),"Payment ("+e.status+")","","","SGD",money(e.total),"1","","",money(e.total),"0","0",names([e.from]),names([e.to]),""])
      continue
    }
    const d=e.draft, g=s.groups.find(x=>x.id===d.group), stop=g?.parent?s.groups.find(x=>x.id===g.parent):g
    rows.push([e.date,d.title,d.category,stop?.name??"",g?.parent?g.name:"",d.currency,(d.refund?"-":"")+d.amount,
      d.rate,d.currency==="SGD"?"":d.source,d.rateDate??"",money(e.total),money(e.shares[s.me.id]),
      money(e.payers[s.me.id]),names(Object.keys(e.payers)),names(d.people),d.note])
  }
  function cell(v:string){
    const unsafe=/^\s*[=+@-]/.test(v)&&!/^-[0-9]+(\.[0-9]+)?$/.test(v)
    return '"'+(unsafe?"'":"")+v.replaceAll('"','""')+'"'
  }
  return rows.map(row=>row.map(cell).join(",")).join("\r\n")
}

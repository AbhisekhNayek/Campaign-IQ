/** Compare validated ISO instants, including precision beyond Date's milliseconds. */
export function atOrBefore(value:string,cutoff:string):boolean {
 const a=Date.parse(value),b=Date.parse(cutoff);
 if(!Number.isFinite(a)||!Number.isFinite(b))return false;
 if(a!==b)return a<b;
 const remainder=(iso:string)=>(/\.(\d+)/.exec(iso)?.[1]??"").slice(3).replace(/0+$/,"");
 return remainder(value)<=remainder(cutoff);
}


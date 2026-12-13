// Shivam Bajpai | 075042 | Assignment 1 | Campus drinks kiosk
// Synthetic data, September 2026. No real customer records.
// Run in an Atlas-connected mongosh: load("C:/DBMS/assignment1/Shivam_075042_Assignment1.js")
{
const d=db.getSiblingDB('bdma_075042_assignment1');

const assertOK=(ok,message)=>{if(!ok)throw new Error(message);};
const install=(name,docs)=>{
 const old=d.getCollectionInfos({name})[0];
 if(old) assertOK(old.type==='collection','Expected collection '+name);
 else d.createCollection(name);
 const c=d.getCollection(name);
 const existing=new Map(c.find({}).toArray().map(x=>[String(x._id),x]));
 for(const x of docs){const y=existing.get(String(x._id));if(y)assertOK(EJSON.stringify(x,{relaxed:false})===EJSON.stringify(y,{relaxed:false}),'Existing data differs: '+name+' '+x._id);}
 const missing=docs.filter(x=>!existing.has(String(x._id)));
 assertOK(existing.size+missing.length===docs.length,'Unexpected extra rows: '+name);
 for(let i=0;i<missing.length;i+=1000)c.insertMany(missing.slice(i,i+1000));
 assertOK(c.countDocuments({})===docs.length,'Count mismatch: '+name);
 print(name+' | '+docs.length+' documents verified');return c;
}

const stores=[{_id:'K',name:'Campus'},{_id:'M',name:'Market'}];
install('stores',stores);
const source=[];
for(let i=1;i<=60;i++)source.push({_id:i,orderId:'O'+String(i).padStart(3,'0'),store:i%2?'M':'K',day:'2026-09-'+String(Math.ceil(i/2)).padStart(2,'0'),status:i%5===0?'cancelled':'sold',item:{sku:i%3?'Tea':'Coffee',qty:i%4+1,price:i%3?30:50}});
source[0].status=' SOLD ';source[1].item.qty='3';source[2].store='X';source[3].day='2026-09-31';source[4].item.qty=-1;source[5].status=null;
source.push({...JSON.parse(JSON.stringify(source[6])),_id:61});
install('orders_raw',source);
const pipelines={"Raw_Validation": [{"$lookup": {"from": "stores", "localField": "store", "foreignField": "_id", "as": "storeMatch"}}, {"$set": {"cleanStatus": {"$toLower": {"$trim": {"input": {"$ifNull": ["$status", ""]}}}}, "cleanQty": {"$convert": {"input": "$item.qty", "to": "int", "onError": null, "onNull": null}}, "cleanDay": {"$dateFromString": {"dateString": "$day", "format": "%Y-%m-%d", "timezone": "UTC", "onError": null, "onNull": null}}}}], "Raw_Duplicates": [{"$group": {"_id": "$orderId", "n": {"$sum": 1}}}, {"$match": {"n": {"$gt": 1}}}], "Sales_by_store": [{"$match": {"status": "sold"}}, {"$lookup": {"from": "stores", "localField": "store", "foreignField": "_id", "as": "shop"}}, {"$unwind": "$shop"}, {"$group": {"_id": "$shop.name", "orders": {"$sum": 1}, "INR": {"$sum": {"$multiply": ["$item.qty", "$item.price"]}}}}, {"$sort": {"INR": -1}}], "Clean_Orphans": [{"$lookup": {"from": "stores", "localField": "store", "foreignField": "_id", "as": "storeMatch"}}, {"$match": {"storeMatch": {"$size": 0}}}], "Clean_Totals": [{"$group": {"_id": "$status", "orders": {"$sum": 1}, "lineValue": {"$sum": {"$multiply": ["$item.qty", "$item.price"]}}}}]};
const staged=d.orders_raw.aggregate(pipelines.Raw_Validation.concat([{$sort:{_id:1}}])).toArray();
const seen=new Set(),clean=[],log=[];
const action=(x,reason)=>{log.push({_id:log.length+1,sourceRow:x._id,orderId:x.orderId,reason});}
for(const x of staged){
 if(seen.has(x.orderId)){action(x,'duplicate ID removed');continue;}seen.add(x.orderId);
 if(!x.cleanStatus){action(x,'missing status removed');continue;}
 assertOK(['sold','cancelled'].includes(x.cleanStatus),'Unknown status');
 if(x.status!==x.cleanStatus)action(x,'status normalised');
 if(x.storeMatch.length!==1){action(x,'broken store removed');continue;}
 if(!x.cleanDay || x.cleanDay.toISOString().slice(0,10)!==x.day){action(x,'invalid date removed');continue;}
 if(typeof x.item.qty==='string')action(x,'quantity cast to integer');
 if(!Number.isInteger(x.cleanQty)||x.cleanQty<1||x.cleanQty>4){action(x,'invalid quantity removed');continue;}
 assertOK(x.cleanDay.getUTCFullYear()===2026&&x.cleanDay.getUTCMonth()===8,'Invalid period');
 assertOK(x.item.price===({Tea:30,Coffee:50})[x.item.sku],'Invalid price');
 clean.push({_id:x.orderId,store:x.store,day:x.cleanDay,status:x.cleanStatus,item:{sku:x.item.sku,qty:x.cleanQty,price:x.item.price}});
}
assertOK(clean.length===56 && log.length===7,'Cleaning mismatch');
install('orders',clean);install('cleaning_log',log);
const bad=d.orders.find({$or:[{status:{$nin:['sold','cancelled']}},{'item.qty':{$not:{$gte:1,$lte:4}}},{day:{$not:{$type:'date'}}}]}).toArray();
assertOK(bad.length===0&&d.orders.aggregate(pipelines.Clean_Orphans).toArray().length===0,'Clean data recheck');
const filter={status:'sold','item.qty':{$gte:3}};
const top=d.orders.find(filter,{day:1,'item.qty':1,store:1}).sort({'item.qty':-1,_id:1}).limit(5).toArray();
assertOK(d.orders.countDocuments(filter)===22,'Filter check');
const byStore=d.orders.aggregate(pipelines.Sales_by_store).toArray();
const sold=clean.filter(x=>x.status==='sold');
assertOK(sold.length===45&&sold.reduce((s,x)=>s+x.item.qty*x.item.price,0)===4020,'Independent sales control');
assertOK(byStore.length===2 && byStore[0]._id==='Market'&&byStore[0].INR===2440&&byStore[0].orders===23&&byStore[1].INR===1580&&byStore[1].orders===22,'Store results mismatch');
print('Cleaning trail');printjson(log);print('Largest sold orders');printjson(top);print('Sales by store');printjson(byStore);
install('results',[{_id:'summary',raw:61,clean:56,sold:45,cancelled:11,largeSold:22,salesINR:4020,byStore}]);
print('PASS | Assignment 1 | bdma_075042_assignment1 | Refresh Compass');
}

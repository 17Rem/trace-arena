// All timings are in seconds, turn rates in radians/s. Quicker recognition,
// better reads and varied movement are independent of gun and player physics.
export const skills=[
  {id:'normal',name:'普通',note:'基础跟枪，长距离横移，偶尔滑铲',
    scan:.137,plan:.155,react:.305,delay:.148,sample:.048,settle:.24,
    follow:13,noise:.31,lead:.729,head:.045,focus:1.12,
    search:2.18,turn:3.92,accel:21,short:0,dip:0,slide:.18,wall:0,redirect:0},
  {id:'skilled',name:'精通',note:'预判走位，交替横移，会滑铲跳和蹬墙跳',
    scan:.101,plan:.116,react:.225,delay:.108,sample:.033,settle:.185,
    follow:18,noise:.209,lead:.795,head:.115,focus:.97,
    search:2.43,turn:4.5,accel:26,short:.32,dip:.23,slide:.46,wall:.34,redirect:.18},
  {id:'hard',name:'困难',note:'顶尖跟枪，探身压枪，衔接蹬墙跳和空中变向',
    scan:.077,plan:.093,react:.168,delay:.088,sample:.024,settle:.141,
    follow:20,noise:.15,lead:.825,head:.205,focus:.9,
    search:2.64,turn:4.95,accel:31,short:.52,dip:.34,slide:.72,wall:.69,redirect:.49},
  {id:'hell',name:'地狱',note:'更快判断变向，连续压制，精确把握身法时机',
    scan:.068,plan:.081,react:.147,delay:.074,sample:.018,settle:.122,
    follow:23,noise:.108,lead:.91,head:.265,focus:.87,
    search:2.73,turn:5.18,accel:34,short:.59,dip:.38,slide:.81,wall:.82,redirect:.64}
]
export const skillIndex=id=>Math.max(0,skills.findIndex(s=>s.id===id))
export const tier=g=>skills[g.botTier]?g.botTier:0

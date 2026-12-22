// Request the unaccelerated stream synchronously inside the user's play click.
// No parallel pointerrawupdate listener. The single mousemove stream contains
// all movement counts and is integrated exactly once before rendering.
export function requestMovement(target,raw,notify,allowed,failed) {
  const reject=err=>{
    notify('failed')
    failed(err)
  }
  function attempt(unadjusted){
    if(!allowed())return
    const unsupported=err=>{
      if(!allowed())return
      if(unadjusted && (err?.name==='NotSupportedError'||err?.name==='TypeError')){
        attempt(false)
        return
      }
      reject(err)
    }
    let answer
    try{
      answer=unadjusted?target.requestPointerLock({unadjustedMovement:true}):target.requestPointerLock()
    }catch(err){
      unsupported(err)
      return
    }
    const mode=unadjusted?'accepted':raw?'fallback':'standard'
    if(answer && typeof answer.then==='function'){
      notify('pending')
      answer.then(()=>notify(mode),unsupported)
    }else{
      // Legacy implementations can ignore the options object. A locked pointer
      // by itself does not establish that the operating system bypassed acceleration.
      notify(unadjusted?'unknown':mode)
    }
  }
  attempt(raw)
}
export const rawLabel={
  ready:'进入靶场或对局时请求无加速鼠标输入。',
  pending:'正在请求原始输入…',
  accepted:'上次锁定时，浏览器已接受原始输入请求。',
  unknown:'已请求原始输入，浏览器未返回确认。',
  fallback:'浏览器不支持原始输入，上次使用了普通输入。',
  failed:'上次未能锁定鼠标，点击游戏画面可重试。',
  standard:'使用浏览器普通输入。下次锁定时应用改动。'
}

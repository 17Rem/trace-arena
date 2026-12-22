// The original settings store is also used by this edition. Unknown legacy
// armour/paint IDs fall back to the red target without resetting other prefs.
export const paints = [
  {id:'coral', name:'珊瑚红', hex:0xff394c},
  {id:'orange',name:'橘橙',hex:0xff8024},
  {id:'lemon', name:'柠檬黄', hex:0xffdf35},
  {id:'lime', name:'荧光绿', hex:0x81ed46},
  {id:'orchid',name:'兰紫',hex:0xb47aff},
  {id:'pink',name:'玫红',hex:0xff55ae},
]
export const heads = [
  {id:'standard', name:'同色', desc:'跟随靶身颜色'},
  {id:'pearl', name:'珍珠白', desc:'暗处更醒目', hex:0xfff9e8},
  {id:'gold', name:'亮黄', desc:'突出头部位置', hex:0xffdf54},
  {id:'slate', name:'深灰', desc:'适合明亮场景', hex:0x414e67},
]
export const TEAM_COLOR = 0x30bcff

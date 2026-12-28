// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does hand-drawn pixel art (free packs) look less machine-made than the painted pieces? (hero)
// The player: ansimuz's Gothic Hero (CC0) with a hand-pixelled skull head, cape and armour per worn skull. One atlas per
// skull, hero-<key>.png, drawn frame by frame. Drawing only: no hitbox, timing or state is touched.
const PXH_GEO = {"wanderer":{"idle":{"y0":0,"fw":30,"fh":48,"foot":[16,47],"n":4,"fps":6},"run":{"y0":48,"fw":49,"fh":50,"foot":[33,49],"n":12,"fps":16},"start":{"y0":98,"fw":43,"fh":50,"foot":[27,49],"n":2,"fps":20,"loop":false},"stop":{"y0":148,"fw":49,"fh":46,"foot":[36,45],"n":4,"fps":20,"loop":false},"turn":{"y0":194,"fw":50,"fh":49,"foot":[34,48],"n":3,"fps":20,"loop":false},"jump":{"y0":243,"fw":44,"fh":53,"foot":[25,49],"n":4,"fps":6,"loop":false},"fall":{"y0":296,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":355,"fw":45,"fh":44,"foot":[31,43],"n":4,"fps":20,"loop":false},"crouch":{"y0":399,"fw":34,"fh":39,"foot":[20,38],"n":3,"fps":16,"loop":false},"attack1":{"y0":438,"fw":72,"fh":55,"foot":[33,50],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":493,"fw":74,"fh":63,"foot":[34,57],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":556,"fw":77,"fh":47,"foot":[33,44],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":603,"fw":60,"fh":38,"foot":[16,35],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":641,"fw":70,"fh":55,"foot":[31,52],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":696,"fw":57,"fh":39,"foot":[33,38],"n":11,"fps":17,"loop":false},"flip":{"y0":735,"fw":52,"fh":48,"foot":[28,47],"n":8,"fps":20,"loop":false},"hurt":{"y0":783,"fw":42,"fh":44,"foot":[30,43],"n":3,"fps":8,"loop":false},"death":{"y0":827,"fw":69,"fh":43,"foot":[37,42],"n":8,"fps":8,"loop":false},"heal":{"y0":870,"fw":32,"fh":48,"foot":[16,47],"n":5,"fps":6.25,"loop":false},"cast":{"y0":918,"fw":56,"fh":46,"foot":[31,45],"n":6,"fps":10,"loop":false}},"shade":{"idle":{"y0":0,"fw":29,"fh":47,"foot":[16,46],"n":4,"fps":6},"run":{"y0":47,"fw":49,"fh":49,"foot":[33,48],"n":12,"fps":16},"start":{"y0":96,"fw":43,"fh":49,"foot":[27,48],"n":2,"fps":20,"loop":false},"stop":{"y0":145,"fw":49,"fh":45,"foot":[36,44],"n":4,"fps":20,"loop":false},"turn":{"y0":190,"fw":47,"fh":48,"foot":[34,47],"n":3,"fps":20,"loop":false},"jump":{"y0":238,"fw":44,"fh":52,"foot":[25,48],"n":4,"fps":6,"loop":false},"fall":{"y0":290,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":349,"fw":44,"fh":43,"foot":[31,42],"n":4,"fps":20,"loop":false},"crouch":{"y0":392,"fw":33,"fh":38,"foot":[20,37],"n":3,"fps":16,"loop":false},"attack1":{"y0":430,"fw":68,"fh":47,"foot":[33,45],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":477,"fw":70,"fh":57,"foot":[34,53],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":534,"fw":73,"fh":44,"foot":[33,43],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":578,"fw":57,"fh":35,"foot":[16,34],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":613,"fw":67,"fh":53,"foot":[31,52],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":666,"fw":49,"fh":38,"foot":[33,37],"n":11,"fps":17,"loop":false},"flip":{"y0":704,"fw":44,"fh":43,"foot":[28,42],"n":8,"fps":20,"loop":false},"hurt":{"y0":747,"fw":46,"fh":43,"foot":[34,42],"n":3,"fps":8,"loop":false},"death":{"y0":790,"fw":66,"fh":42,"foot":[37,41],"n":8,"fps":8,"loop":false},"heal":{"y0":832,"fw":32,"fh":47,"foot":[16,46],"n":5,"fps":6.25,"loop":false},"cast":{"y0":879,"fw":56,"fh":45,"foot":[31,44],"n":6,"fps":10,"loop":false}},"warden":{"idle":{"y0":0,"fw":31,"fh":48,"foot":[16,47],"n":4,"fps":6},"run":{"y0":48,"fw":49,"fh":50,"foot":[33,49],"n":12,"fps":16},"start":{"y0":98,"fw":44,"fh":50,"foot":[27,49],"n":2,"fps":20,"loop":false},"stop":{"y0":148,"fw":50,"fh":46,"foot":[36,45],"n":4,"fps":20,"loop":false},"turn":{"y0":194,"fw":51,"fh":49,"foot":[34,48],"n":3,"fps":20,"loop":false},"jump":{"y0":243,"fw":44,"fh":53,"foot":[25,49],"n":4,"fps":6,"loop":false},"fall":{"y0":296,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":355,"fw":46,"fh":44,"foot":[31,43],"n":4,"fps":20,"loop":false},"crouch":{"y0":399,"fw":35,"fh":39,"foot":[20,38],"n":3,"fps":16,"loop":false},"attack1":{"y0":438,"fw":83,"fh":74,"foot":[33,58],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":512,"fw":86,"fh":84,"foot":[34,69],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":596,"fw":89,"fh":59,"foot":[33,44],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":655,"fw":79,"fh":49,"foot":[23,35],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":704,"fw":82,"fh":77,"foot":[31,62],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":781,"fw":58,"fh":40,"foot":[33,39],"n":11,"fps":17,"loop":false},"flip":{"y0":821,"fw":53,"fh":49,"foot":[28,48],"n":8,"fps":20,"loop":false},"hurt":{"y0":870,"fw":43,"fh":44,"foot":[31,43],"n":3,"fps":8,"loop":false},"death":{"y0":914,"fw":70,"fh":43,"foot":[37,42],"n":8,"fps":8,"loop":false},"heal":{"y0":957,"fw":32,"fh":48,"foot":[16,47],"n":5,"fps":6.25,"loop":false},"cast":{"y0":1005,"fw":56,"fh":46,"foot":[31,45],"n":6,"fps":10,"loop":false}},"wick":{"idle":{"y0":0,"fw":29,"fh":51,"foot":[16,50],"n":4,"fps":6},"run":{"y0":51,"fw":49,"fh":53,"foot":[33,52],"n":12,"fps":16},"start":{"y0":104,"fw":43,"fh":53,"foot":[27,52],"n":2,"fps":20,"loop":false},"stop":{"y0":157,"fw":49,"fh":49,"foot":[36,48],"n":4,"fps":20,"loop":false},"turn":{"y0":206,"fw":47,"fh":52,"foot":[34,51],"n":3,"fps":20,"loop":false},"jump":{"y0":258,"fw":44,"fh":56,"foot":[25,52],"n":4,"fps":6,"loop":false},"fall":{"y0":314,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":373,"fw":44,"fh":47,"foot":[31,46],"n":4,"fps":20,"loop":false},"crouch":{"y0":420,"fw":33,"fh":42,"foot":[20,41],"n":3,"fps":16,"loop":false},"attack1":{"y0":462,"fw":68,"fh":52,"foot":[33,51],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":514,"fw":70,"fh":59,"foot":[34,56],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":573,"fw":73,"fh":48,"foot":[33,47],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":621,"fw":56,"fh":39,"foot":[16,38],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":660,"fw":67,"fh":53,"foot":[31,52],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":713,"fw":56,"fh":42,"foot":[33,41],"n":11,"fps":17,"loop":false},"flip":{"y0":755,"fw":51,"fh":47,"foot":[28,46],"n":8,"fps":20,"loop":false},"hurt":{"y0":802,"fw":39,"fh":47,"foot":[27,46],"n":3,"fps":8,"loop":false},"death":{"y0":849,"fw":66,"fh":46,"foot":[37,45],"n":8,"fps":8,"loop":false},"heal":{"y0":895,"fw":32,"fh":51,"foot":[16,50],"n":5,"fps":6.25,"loop":false},"cast":{"y0":946,"fw":56,"fh":49,"foot":[31,48],"n":6,"fps":10,"loop":false}},"hush":{"idle":{"y0":0,"fw":29,"fh":46,"foot":[16,45],"n":4,"fps":6},"run":{"y0":46,"fw":49,"fh":48,"foot":[33,47],"n":12,"fps":16},"start":{"y0":94,"fw":43,"fh":48,"foot":[27,47],"n":2,"fps":20,"loop":false},"stop":{"y0":142,"fw":49,"fh":44,"foot":[36,43],"n":4,"fps":20,"loop":false},"turn":{"y0":186,"fw":47,"fh":47,"foot":[34,46],"n":3,"fps":20,"loop":false},"jump":{"y0":233,"fw":44,"fh":51,"foot":[25,47],"n":4,"fps":6,"loop":false},"fall":{"y0":284,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":343,"fw":44,"fh":42,"foot":[31,41],"n":4,"fps":20,"loop":false},"crouch":{"y0":385,"fw":33,"fh":37,"foot":[20,36],"n":3,"fps":16,"loop":false},"attack1":{"y0":422,"fw":71,"fh":54,"foot":[33,50],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":476,"fw":73,"fh":61,"foot":[34,56],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":537,"fw":76,"fh":44,"foot":[33,42],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":581,"fw":59,"fh":35,"foot":[16,33],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":616,"fw":70,"fh":54,"foot":[31,52],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":670,"fw":52,"fh":37,"foot":[33,36],"n":11,"fps":17,"loop":false},"flip":{"y0":707,"fw":47,"fh":43,"foot":[28,42],"n":8,"fps":20,"loop":false},"hurt":{"y0":750,"fw":39,"fh":42,"foot":[27,41],"n":3,"fps":8,"loop":false},"death":{"y0":792,"fw":66,"fh":41,"foot":[37,40],"n":8,"fps":8,"loop":false},"heal":{"y0":833,"fw":32,"fh":46,"foot":[16,45],"n":5,"fps":6.25,"loop":false},"cast":{"y0":879,"fw":56,"fh":44,"foot":[31,43],"n":6,"fps":10,"loop":false}},"gravedigger":{"idle":{"y0":0,"fw":30,"fh":48,"foot":[16,47],"n":4,"fps":6},"run":{"y0":48,"fw":49,"fh":50,"foot":[33,49],"n":12,"fps":16},"start":{"y0":98,"fw":43,"fh":50,"foot":[27,49],"n":2,"fps":20,"loop":false},"stop":{"y0":148,"fw":49,"fh":46,"foot":[36,45],"n":4,"fps":20,"loop":false},"turn":{"y0":194,"fw":50,"fh":49,"foot":[34,48],"n":3,"fps":20,"loop":false},"jump":{"y0":243,"fw":44,"fh":53,"foot":[25,49],"n":4,"fps":6,"loop":false},"fall":{"y0":296,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":355,"fw":45,"fh":44,"foot":[31,43],"n":4,"fps":20,"loop":false},"crouch":{"y0":399,"fw":34,"fh":39,"foot":[20,38],"n":3,"fps":16,"loop":false},"attack1":{"y0":438,"fw":79,"fh":67,"foot":[33,55],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":505,"fw":81,"fh":77,"foot":[34,65],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":582,"fw":84,"fh":55,"foot":[33,44],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":637,"fw":70,"fh":45,"foot":[19,35],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":682,"fw":78,"fh":69,"foot":[31,58],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":751,"fw":53,"fh":39,"foot":[33,38],"n":11,"fps":17,"loop":false},"flip":{"y0":790,"fw":48,"fh":44,"foot":[28,43],"n":8,"fps":20,"loop":false},"hurt":{"y0":834,"fw":40,"fh":44,"foot":[28,43],"n":3,"fps":8,"loop":false},"death":{"y0":878,"fw":69,"fh":43,"foot":[37,42],"n":8,"fps":8,"loop":false},"heal":{"y0":921,"fw":32,"fh":48,"foot":[16,47],"n":5,"fps":6.25,"loop":false},"cast":{"y0":969,"fw":56,"fh":46,"foot":[31,45],"n":6,"fps":10,"loop":false}},"glasscrown":{"idle":{"y0":0,"fw":29,"fh":51,"foot":[16,50],"n":4,"fps":6},"run":{"y0":51,"fw":49,"fh":53,"foot":[33,52],"n":12,"fps":16},"start":{"y0":104,"fw":43,"fh":53,"foot":[27,52],"n":2,"fps":20,"loop":false},"stop":{"y0":157,"fw":49,"fh":49,"foot":[36,48],"n":4,"fps":20,"loop":false},"turn":{"y0":206,"fw":47,"fh":52,"foot":[34,51],"n":3,"fps":20,"loop":false},"jump":{"y0":258,"fw":44,"fh":56,"foot":[25,52],"n":4,"fps":6,"loop":false},"fall":{"y0":314,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":373,"fw":44,"fh":47,"foot":[31,46],"n":4,"fps":20,"loop":false},"crouch":{"y0":420,"fw":33,"fh":42,"foot":[20,41],"n":3,"fps":16,"loop":false},"attack1":{"y0":462,"fw":72,"fh":55,"foot":[33,50],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":517,"fw":74,"fh":63,"foot":[34,57],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":580,"fw":77,"fh":50,"foot":[33,47],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":630,"fw":60,"fh":41,"foot":[16,38],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":671,"fw":70,"fh":55,"foot":[31,52],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":726,"fw":55,"fh":42,"foot":[33,41],"n":11,"fps":17,"loop":false},"flip":{"y0":768,"fw":50,"fh":46,"foot":[28,45],"n":8,"fps":20,"loop":false},"hurt":{"y0":814,"fw":39,"fh":47,"foot":[27,46],"n":3,"fps":8,"loop":false},"death":{"y0":861,"fw":66,"fh":46,"foot":[37,45],"n":8,"fps":8,"loop":false},"heal":{"y0":907,"fw":32,"fh":51,"foot":[16,50],"n":5,"fps":6.25,"loop":false},"cast":{"y0":958,"fw":56,"fh":49,"foot":[31,48],"n":6,"fps":10,"loop":false}},"ebb":{"idle":{"y0":0,"fw":29,"fh":46,"foot":[16,45],"n":4,"fps":6},"run":{"y0":46,"fw":49,"fh":48,"foot":[33,47],"n":12,"fps":16},"start":{"y0":94,"fw":43,"fh":48,"foot":[27,47],"n":2,"fps":20,"loop":false},"stop":{"y0":142,"fw":49,"fh":44,"foot":[36,43],"n":4,"fps":20,"loop":false},"turn":{"y0":186,"fw":48,"fh":47,"foot":[34,46],"n":3,"fps":20,"loop":false},"jump":{"y0":233,"fw":44,"fh":51,"foot":[25,47],"n":4,"fps":6,"loop":false},"fall":{"y0":284,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":343,"fw":44,"fh":42,"foot":[31,41],"n":4,"fps":20,"loop":false},"crouch":{"y0":385,"fw":33,"fh":37,"foot":[20,36],"n":3,"fps":16,"loop":false},"attack1":{"y0":422,"fw":71,"fh":55,"foot":[33,50],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":477,"fw":74,"fh":63,"foot":[34,57],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":540,"fw":77,"fh":45,"foot":[33,42],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":585,"fw":60,"fh":36,"foot":[16,33],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":621,"fw":71,"fh":55,"foot":[31,52],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":676,"fw":52,"fh":37,"foot":[33,36],"n":11,"fps":17,"loop":false},"flip":{"y0":713,"fw":47,"fh":43,"foot":[28,42],"n":8,"fps":20,"loop":false},"hurt":{"y0":756,"fw":38,"fh":42,"foot":[26,41],"n":3,"fps":8,"loop":false},"death":{"y0":798,"fw":67,"fh":41,"foot":[37,40],"n":8,"fps":8,"loop":false},"heal":{"y0":839,"fw":32,"fh":46,"foot":[16,45],"n":5,"fps":6.25,"loop":false},"cast":{"y0":885,"fw":56,"fh":44,"foot":[31,43],"n":6,"fps":10,"loop":false}},"millstone":{"idle":{"y0":0,"fw":29,"fh":49,"foot":[16,48],"n":4,"fps":6},"run":{"y0":49,"fw":49,"fh":51,"foot":[33,50],"n":12,"fps":16},"start":{"y0":100,"fw":43,"fh":51,"foot":[27,50],"n":2,"fps":20,"loop":false},"stop":{"y0":151,"fw":49,"fh":47,"foot":[36,46],"n":4,"fps":20,"loop":false},"turn":{"y0":198,"fw":48,"fh":50,"foot":[34,49],"n":3,"fps":20,"loop":false},"jump":{"y0":248,"fw":44,"fh":54,"foot":[25,50],"n":4,"fps":6,"loop":false},"fall":{"y0":302,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":361,"fw":44,"fh":45,"foot":[31,44],"n":4,"fps":20,"loop":false},"crouch":{"y0":406,"fw":33,"fh":40,"foot":[20,39],"n":3,"fps":16,"loop":false},"attack1":{"y0":446,"fw":78,"fh":69,"foot":[33,57],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":515,"fw":81,"fh":76,"foot":[34,64],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":591,"fw":84,"fh":55,"foot":[33,45],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":646,"fw":70,"fh":47,"foot":[19,37],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":693,"fw":77,"fh":68,"foot":[31,58],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":761,"fw":56,"fh":40,"foot":[33,39],"n":11,"fps":17,"loop":false},"flip":{"y0":801,"fw":51,"fh":47,"foot":[28,46],"n":8,"fps":20,"loop":false},"hurt":{"y0":848,"fw":40,"fh":45,"foot":[28,44],"n":3,"fps":8,"loop":false},"death":{"y0":893,"fw":67,"fh":44,"foot":[37,43],"n":8,"fps":8,"loop":false},"heal":{"y0":937,"fw":32,"fh":49,"foot":[16,48],"n":5,"fps":6.25,"loop":false},"cast":{"y0":986,"fw":56,"fh":47,"foot":[31,46],"n":6,"fps":10,"loop":false}},"rotbeak":{"idle":{"y0":0,"fw":35,"fh":48,"foot":[16,47],"n":4,"fps":6},"run":{"y0":48,"fw":52,"fh":50,"foot":[33,49],"n":12,"fps":16},"start":{"y0":98,"fw":48,"fh":50,"foot":[27,49],"n":2,"fps":20,"loop":false},"stop":{"y0":148,"fw":54,"fh":46,"foot":[36,45],"n":4,"fps":20,"loop":false},"turn":{"y0":194,"fw":55,"fh":49,"foot":[34,48],"n":3,"fps":20,"loop":false},"jump":{"y0":243,"fw":45,"fh":53,"foot":[25,49],"n":4,"fps":6,"loop":false},"fall":{"y0":296,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":355,"fw":50,"fh":44,"foot":[31,43],"n":4,"fps":20,"loop":false},"crouch":{"y0":399,"fw":39,"fh":39,"foot":[20,38],"n":3,"fps":16,"loop":false},"attack1":{"y0":438,"fw":72,"fh":58,"foot":[33,53],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":496,"fw":73,"fh":59,"foot":[34,57],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":555,"fw":76,"fh":47,"foot":[33,44],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":602,"fw":59,"fh":40,"foot":[16,35],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":642,"fw":68,"fh":55,"foot":[31,52],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":697,"fw":55,"fh":39,"foot":[33,38],"n":11,"fps":17,"loop":false},"flip":{"y0":736,"fw":50,"fh":47,"foot":[28,46],"n":8,"fps":20,"loop":false},"hurt":{"y0":783,"fw":40,"fh":44,"foot":[28,43],"n":3,"fps":8,"loop":false},"death":{"y0":827,"fw":74,"fh":43,"foot":[37,42],"n":8,"fps":8,"loop":false},"heal":{"y0":870,"fw":35,"fh":48,"foot":[16,47],"n":5,"fps":6.25,"loop":false},"cast":{"y0":918,"fw":56,"fh":46,"foot":[31,45],"n":6,"fps":10,"loop":false}},"cradle":{"idle":{"y0":0,"fw":29,"fh":51,"foot":[16,50],"n":4,"fps":6},"run":{"y0":51,"fw":49,"fh":53,"foot":[33,52],"n":12,"fps":16},"start":{"y0":104,"fw":43,"fh":49,"foot":[27,48],"n":2,"fps":20,"loop":false},"stop":{"y0":153,"fw":49,"fh":45,"foot":[36,44],"n":4,"fps":20,"loop":false},"turn":{"y0":198,"fw":48,"fh":48,"foot":[34,47],"n":3,"fps":20,"loop":false},"jump":{"y0":246,"fw":44,"fh":53,"foot":[25,49],"n":4,"fps":6,"loop":false},"fall":{"y0":299,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":358,"fw":44,"fh":43,"foot":[31,42],"n":4,"fps":20,"loop":false},"crouch":{"y0":401,"fw":33,"fh":42,"foot":[20,41],"n":3,"fps":16,"loop":false},"attack1":{"y0":443,"fw":88,"fh":81,"foot":[34,61],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":524,"fw":90,"fh":92,"foot":[34,73],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":616,"fw":93,"fh":62,"foot":[33,43],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":678,"fw":87,"fh":54,"foot":[27,37],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":732,"fw":86,"fh":84,"foot":[31,65],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":816,"fw":56,"fh":38,"foot":[33,37],"n":11,"fps":17,"loop":false},"flip":{"y0":854,"fw":51,"fh":47,"foot":[28,46],"n":8,"fps":20,"loop":false},"hurt":{"y0":901,"fw":41,"fh":46,"foot":[29,45],"n":3,"fps":8,"loop":false},"death":{"y0":947,"fw":67,"fh":46,"foot":[37,45],"n":8,"fps":8,"loop":false},"heal":{"y0":993,"fw":32,"fh":51,"foot":[16,50],"n":5,"fps":6.25,"loop":false},"cast":{"y0":1044,"fw":56,"fh":45,"foot":[31,44],"n":6,"fps":10,"loop":false}},"cracked":{"idle":{"y0":0,"fw":29,"fh":42,"foot":[16,41],"n":4,"fps":6},"run":{"y0":42,"fw":49,"fh":44,"foot":[33,43],"n":12,"fps":16},"start":{"y0":86,"fw":43,"fh":44,"foot":[27,43],"n":2,"fps":20,"loop":false},"stop":{"y0":130,"fw":49,"fh":40,"foot":[36,39],"n":4,"fps":20,"loop":false},"turn":{"y0":170,"fw":46,"fh":46,"foot":[33,45],"n":3,"fps":20,"loop":false},"jump":{"y0":216,"fw":44,"fh":46,"foot":[25,43],"n":4,"fps":6,"loop":false},"fall":{"y0":262,"fw":50,"fh":59,"foot":[30,58],"n":5,"fps":6,"loop":false},"land":{"y0":321,"fw":44,"fh":39,"foot":[31,38],"n":4,"fps":20,"loop":false},"crouch":{"y0":360,"fw":33,"fh":33,"foot":[20,32],"n":3,"fps":16,"loop":false},"attack1":{"y0":393,"fw":69,"fh":50,"foot":[33,48],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack2":{"y0":443,"fw":69,"fh":57,"foot":[32,54],"n":8,"fps":20,"loop":false,"w":2,"s":3},"attack3":{"y0":500,"fw":74,"fh":39,"foot":[33,38],"n":8,"fps":20,"loop":false,"w":2,"s":3},"crouchAtk":{"y0":539,"fw":56,"fh":31,"foot":[15,30],"n":6,"fps":20,"loop":false,"w":1,"s":3},"airAttack":{"y0":570,"fw":68,"fh":53,"foot":[31,52],"n":7,"fps":16,"loop":false,"w":2,"s":3},"roll":{"y0":623,"fw":48,"fh":33,"foot":[32,32],"n":11,"fps":17,"loop":false},"flip":{"y0":656,"fw":44,"fh":42,"foot":[28,41],"n":8,"fps":20,"loop":false},"hurt":{"y0":698,"fw":36,"fh":38,"foot":[24,37],"n":3,"fps":8,"loop":false},"death":{"y0":736,"fw":65,"fh":37,"foot":[37,36],"n":8,"fps":8,"loop":false},"heal":{"y0":773,"fw":32,"fh":42,"foot":[16,41],"n":5,"fps":6.25,"loop":false},"cast":{"y0":815,"fw":55,"fh":42,"foot":[30,41],"n":6,"fps":10,"loop":false}}}, PXH_HEADS = {"wanderer":[0,18,18],"shade":[1,19,17],"warden":[2,20,18],"wick":[3,12,21],"hush":[4,16,16],"gravedigger":[5,18,18],"glasscrown":[6,12,21],"ebb":[7,14,16],"millstone":[8,14,19],"rotbeak":[9,23,17],"cradle":[10,16,21],"cracked":[11,10,12],"bare":[12,10,12]}; // written by design/v11/hero_moves.py
const PXH_SCALE = 1.5, PXH_CELL = 32;
px_load('hero-heads.png');
for (const k in PXH_GEO) {
  const anims = {}, file = 'hero-' + k + '.png'; px_load(file);
  for (const n in PXH_GEO[k]) { const a = PXH_GEO[k][n]; anims[n] = { file, x0: 0, y0: a.y0, fw: a.fw, fh: a.fh, foot: a.foot, fps: a.fps, loop: a.loop !== false, w: a.w, s: a.s, frames: Array.from({ length: a.n }, (_, i) => [i, 0]) }; }
  PX_DEF.chars['hero_' + k] = { scale: PXH_SCALE, facesLeft: false, fw: anims.idle.fw, fh: anims.idle.fh, foot: anims.idle.foot, anims };
  PX_DEF.hero[k] = 'hero_' + k;
}
PX_DEF.hero.default = 'hero_wanderer';

// ---------------------------------------------------------------- one-colour washes (afterimages, echoes, locked icons)
const PXH_WASH = new Map();
/** A copy of a sheet washed with colour c (strength 0..1). mul: multiply, keeps the drawing's light and dark. */
function pxh_washed(file, c, k, mul) {
  const im = PX_IMG[file]; if (!im) return null;
  const ck = file + c.map(v => v >> 3) + k + (mul ? 'm' : ''); let cv = PXH_WASH.get(ck); if (cv) return cv;
  const L = makeLayer(im.width, im.height); L.imageSmoothingEnabled = false; L.drawImage(im, 0, 0);
  L.globalCompositeOperation = mul ? 'multiply' : 'source-atop'; L.fillStyle = css(c); L.globalAlpha = k; L.fillRect(0, 0, im.width, im.height);
  if (mul) { L.globalAlpha = 1; L.globalCompositeOperation = 'destination-in'; L.drawImage(im, 0, 0); }
  if (PXH_WASH.size > 24) PXH_WASH.clear();
  PXH_WASH.set(ck, L.canvas); return L.canvas;
}
const pxh_same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

// ---------------------------------------------------------------- which drawing
/** Frame of a swing: gather, wind up, then the strike frames while it can hit (the first one short), then the follow-through. */
function pxh_swing(a, t, dur, active, base) {
  const u = t / Math.max(0.01, dur), a0 = active[0] / base, a1 = Math.min(0.9, active[1] / base), w = a.w, s = a.s, r = a.frames.length - w - s;
  if (u < a0) return Math.min(w - 1, Math.floor(Math.pow(u / a0, 0.8) * w));
  if (u < a1) return w + Math.min(s - 1, Math.floor(Math.pow((u - a0) / (a1 - a0), 0.75) * s));
  return w + s + Math.min(r - 1, Math.floor((u - a1) / (1 - a1) * r));
}
/** Specials that are a cut or a blow, by what they look like; every other one is the pointing hand ('cast');
 *  Ember Slash too, its burning crescent is the effect's own. */
const PXH_SPECIAL = { shatter: 'attack2', upheaval: 'attack1', slam: 'attack1', heavydrop: 'airAttack', lance: 'attack3', dash: 'attack3', crossstitch: 'attack3' };
const pxh_span = (a, q) => Math.max(0, Math.min(a.frames.length - 1, Math.floor(q * a.frames.length)));
/** Index of the first limit that v stays under. */
function pxh_step(v, lim) { let i = 0; while (i < lim.length && v >= lim[i]) i++; return i; }
const PXH_CAST = [0.1, 0.25, 0.45, 0.68, 0.86];
/** [animation, frame] of an action. sk: skull config. */
function pxh_action(A, action, t, dur, sk, o) {
  if (action === 'hvWind') return ['attack1', hv_frame(A.attack1, t)]; // heavy.js: the blade goes up and stays
  if (o.hv && action === 'attack') return ['attack1', Math.max(A.attack1.w - 1, pxh_swing(A.attack1, t, dur, sk.active, sk.atk_time))];
  const n = action === 'attack' ? (o.air ? 'airAttack' : o.crouch ? 'crouchAtk' : 'attack' + ((o.step || 0) + 1)) : null;
  if (n) return [n, pxh_swing(A[n], t, dur, sk.active, sk.atk_time)];
  if (action === 'dodge') return ['roll', pxh_span(A.roll, t / dur)];
  if (action === 'heal') return ['heal', pxh_span(A.heal, t / dur)];
  if (action === 'special') {
    const m = PXH_SPECIAL[o.special];
    if (m) return [m, pxh_swing(A[m], t, dur, o.special === 'upheaval' ? [0.13, 0.42] : o.special === 'slam' || m === 'airAttack' ? [0.42, 0.68] : [0.2, 0.65], 1)];
    return ['cast', pxh_step(t / dur, PXH_CAST)];
  }
  return ['idle', 0];
}
const PXH_LAND = [0.05, 0.11, 0.18], PXH_TURN = [0.05, 0.095], PXH_STOP = [0.05, 0.1, 0.15], PXH_FALL = [2, 3, 4, 3];
/** [animation, frame] of the living player. Reads the clocks set in the update hook below, changes nothing. */
function pxh_pose(p, A) {
  if (p.dead) {
    const n = A.death.frames.length;
    const t = p.anim ? p.anim.deadT : p.pxDeadT || 0; // anim.js runs it backwards while Second Wind lifts the bones
    return ['death', Math.min(n - 1, Math.floor(t / tune.an_death_time * n))];
  }
  if (p.action) return pxh_action(A, p.action, p.actionT, p.actionDur, SK(p.actionSkull), { air: p.airAtk, crouch: p.crouching, step: p.comboStep, hv: p.hv, special: p.skillId || SK(p.actionSkull).special });
  if (p.hurtT > 0) return ['hurt', p.hurtT > 0.17 ? 0 : p.hurtT > 0.07 ? 1 : 2];
  if (!p.onGround) {
    const v = p.vel.y, at = p.pxAirT || 0;
    if (p.anim && p.anim.flipT < 0.3) return ['flip', pxh_span(A.flip, p.anim.flipT / 0.3)];
    if (v < -260) return ['jump', at < 0.07 ? 0 : 1 + (Math.floor(at * 9) & 1)];
    return v < 40 ? ['jump', 3] : v < 200 ? ['fall', 0] : v < 330 ? ['fall', 1] : ['fall', PXH_FALL[Math.floor(at * 10) % 4]];
  }
  if (p.crouching) return ['crouch', p.pxCrT > 0.05 ? 1 + (Math.floor((p.pxT || 0) * 2.2) & 1) : 0];
  if (p.pxLandT > 0) return ['land', p.pxLandRun ? 2 : pxh_step(PXH_LAND[2] + 0.07 - p.pxLandT, PXH_LAND)];
  if (p.pxTurnT > 0) return ['turn', pxh_step(0.13 - p.pxTurnT, PXH_TURN)];
  if (p.pxStopT > 0) return ['stop', pxh_step(0.2 - p.pxStopT, PXH_STOP)];
  if (Math.abs(p.vel.x) > 30) { // stride by distance: the feet hold the floor
    const d = p.pxRun || 0; if (d < 26) return ['start', d < 10 ? 0 : 1];
    return ['run', Math.floor((d - 26) / tune.pxh_stride) % A.run.frames.length];
  }
  if (p.pxStandT > 0) return ['crouch', 0];
  if (p.pxSwapT > 0) return ['land', p.pxSwapT > 0.06 ? 2 : 3];
  return ['idle', Math.floor(p.pxT * A.idle.fps) % A.idle.frames.length];
}
Object.assign(CONFIG, { pxh_stride: { value: 15, min: 8, max: 30, step: 1 } }); // px of floor per run drawing (12 to the cycle)

// ---------------------------------------------------------------- drawing
/** Draws one frame with the feet at (x, y). wash: colour of a ghost, null for the real colours. */
function pxh_draw(key, anim, i, x, y, facing, o = {}) {
  if (!o.wash) return px_draw(key, anim, i, x, y, facing, o);
  const d = PX_DEF.chars[key], a = d.anims[anim], im = pxh_washed(a.file, o.wash, o.k || 0.75); if (!im) return false;
  G.save(); G.imageSmoothingEnabled = false; G.translate(Math.round(x), Math.round(y)); G.scale(facing >= 0 ? d.scale : -d.scale, d.scale);
  if (o.alpha !== undefined) G.globalAlpha *= o.alpha;
  G.drawImage(im, i * a.fw, a.y0, a.fw, a.fh, -a.foot[0], -a.foot[1], a.fw, a.fh);
  if (a.s && i >= a.w && i < a.w + a.s && typeof pxs_ghost === 'function') pxs_ghost(key.slice(5), anim, i - a.w, o.wash, o.k || 0.75); // a shadow that strikes shows its cut
  G.restore(); return true;
}
const pxh_key = k => PX_DEF.hero[k] || PX_DEF.hero.default;
const pxh_prevDraw = Player.prototype.draw;
Player.prototype.draw = function (cam) {
  const sk = this.action ? SK(this.actionSkull) : this.skull, key = pxh_key(sk.key);
  if (!px_ready(key)) return pxh_prevDraw.call(this, cam);
  const A = PX_DEF.chars[key].anims, [anim, i] = pxh_pose(this, A), x = this.rect.centerx - cam, y = this.rect.bottom;
  const blink = this.iframes > 0 && !this.dead && this.action !== 'dodge' && Math.trunc(this.iframes * 20) % 2 === 0;
  if (this.onGround) px_shadow(x, y, 30);
  for (const gh of this.pxGhosts || []) pxh_draw(gh.key, gh.anim, gh.i, gh.x - cam, gh.y, gh.f, { wash: gh.c, alpha: 0.5 * gh.t / 0.2 });
  const swap = this.anim && this.anim.swapFrom && this.anim.swapT < 0.1;
  pxh_draw(key, anim, i, x, y, this.facing, { alpha: blink ? 0.45 : 1, flash: this.hurtT > 0.15 || swap ? 0.85 : 0 });
  if (typeof pxs_drawPlayer === 'function') pxs_drawPlayer(this, cam); // the cut in the air and the skull he threw off (hero_slash.js)
  if (this.anim) for (const q of this.anim.puffs || []) { // dust: a small plus of whole pixels that shrinks to a dot
    const k = q.life / q.max, qx = Math.round(q.x + this.rect.x - this.anim.rectX - cam), qy = Math.round(q.y + this.rect.y - this.anim.rectY), c = [142, 130, 136], u = k > 0.6 ? 3 : 1.5;
    rect(c, qx - u * 1.5, qy - u * 0.5, u * 3, u, 0, 0, 200 * k); if (k > 0.3) rect(c, qx - u * 0.5, qy - u * 1.5, u, u * 3, 0, 0, 200 * k);
  }
};
on('update', (g, dt) => { // cosmetic clocks
  const p = g.player; if (!p) return;
  const v = p.vel.x, av = Math.abs(v), pv = p.pxPrevV || 0, free = p.onGround && !p.action && !p.dead && p.hurtT <= 0 && !p.crouching, dec = k => { p[k] = Math.max(0, (p[k] || 0) - dt); };
  dec('pxLandT'); dec('pxTurnT'); dec('pxStopT'); dec('pxStandT'); dec('pxSwapT');
  p.pxAirT = p.onGround ? 0 : (p.pxAirT || 0) + dt;
  if (p.onGround && p.pxWasAir) { const hard = (p.pxPrevVy || 0) > 420; p.pxLandRun = av > 120; p.pxLandT = p.pxLandRun ? 0.06 : hard ? 0.25 : 0.14; } // a small hop skips the deep knees
  if (free) {
    if (p.facing !== p.pxPrevF && Math.abs(pv) > 120) { p.pxTurnT = 0.13; p.pxStopT = 0; }
    else if (av < Math.abs(pv) - 20 && v * pv >= 0 && Math.abs(pv) > 0.6 * p.skull.speed) p.pxStopT = 0.2; // let go of the key: brake
    else if (av > Math.abs(pv) + 20 && p.pxTurnT <= 0) p.pxStopT = 0;
    if (p.pxWasCr) p.pxStandT = 0.06;
  } else { p.pxTurnT = p.pxStopT = p.pxStandT = 0; if (p.action) p.pxLandT = 0; }
  p.pxRun = p.onGround && av > 30 ? (p.pxRun || (p.pxWasAir || p.pxTurnT > 0 ? 26 : 0)) + av * dt : 0; // out of a landing or a turn he is already running
  p.pxCrT = p.crouching ? (p.pxCrT || 0) + dt : 0;
  if (p.skull.key !== p.pxKey) { if (p.pxKey) { p.pxSwapT = 0.12; if (typeof pxs_toss === 'function') pxs_toss(p, p.pxKey); } p.pxKey = p.skull.key; }
  p.pxWasAir = !p.onGround; p.pxWasCr = p.crouching; p.pxPrevV = v; p.pxPrevVy = p.vel.y; p.pxPrevF = p.facing;
  const L = p.pxGhosts || (p.pxGhosts = []); for (const h of L) h.t -= dt; keepIf(L, h => h.t > 0);
  p.pxGhT = (p.pxGhT || 0) - dt;
  if ((p.action === 'dodge' || p.dashing) && !p.dead) {
    const sk = SK(p.actionSkull), key = pxh_key(sk.key);
    if (p.pxGhT <= 0 && px_ready(key)) { const [anim, i] = pxh_pose(p, PX_DEF.chars[key].anims); L.push({ key, anim, i, x: p.rect.centerx, y: p.rect.bottom, f: p.facing, c: sk.color, t: 0.2 }); p.pxGhT = 0.06; }
  } else p.pxGhT = 0;
});

// figures drawn without a player: echoes, the empowered Shade's shadow, the ghost of Echo Step
const pxh_prevDrawPlayer = drawPlayer;
drawPlayer = function (r, facing, skullKey, color, action, t, dur, special, reach, blink, A) {
  const key = pxh_key(skullKey); if (!px_ready(key)) return pxh_prevDrawPlayer(r, facing, skullKey, color, action, t, dur, special, reach, blink, A);
  const sk = SK(skullKey) || SK('wanderer'), an = PX_DEF.chars[key].anims;
  const [anim, i] = action ? pxh_action(an, action, t, dur || 0.3, sk, { special }) : ['idle', Math.floor((typeof run !== 'undefined' && run ? run.time || 0 : 0) * an.idle.fps) % 4];
  const own = pxh_same(color, sk.color), a = an[anim]; pxh_draw(key, anim, i, r.centerx, r.bottom, facing, { wash: own ? null : color, alpha: blink ? 0.45 : 1 });
  if (own && a.s && i >= a.w && i < a.w + a.s && typeof pxs_cut === 'function') pxs_cut(key.slice(5), PXS_ROW[anim], i === a.w ? 0 : 2, r.centerx, r.bottom, facing); // an echo's blow shows its cut too
};
// Ebb's sand selves call the old figure directly, in local space
const pxh_prevFigure = an_figure;
an_figure = function (pose, key, skColor, special, reach, A, mono, alpha, opts) {
  const k = pxh_key(key); if (!mono || !px_ready(k)) return pxh_prevFigure(pose, key, skColor, special, reach, A, mono, alpha, opts);
  const swing = pose.blade !== null && pose.blade !== undefined;
  pxh_draw(k, swing ? 'attack1' : 'idle', swing ? 3 : 0, 0, 0, 1, { wash: mono, alpha: alpha === undefined ? 1 : alpha / 255 });
};

// ---------------------------------------------------------------- skull icons
/** Draws the skull head `key` centred on (x, y); scale = game px per art px. o: { facing, wash, k, mul, alpha }. False until loaded. */
function px_skullIcon(key, x, y, scale = 1.5, o = {}) {
  const b = PXH_HEADS[key] || PXH_HEADS.bare, f = 'hero-heads.png', im = o.wash ? pxh_washed(f, o.wash, o.k === undefined ? 1 : o.k, o.mul) : PX_IMG[f];
  if (!im || !b) return false;
  const [i, w, h] = b, s = scale;
  G.save(); G.imageSmoothingEnabled = false; G.translate(Math.round((x - w * s / 2) * 2) / 2 + w * s / 2, Math.round((y - h * s / 2) * 2) / 2 + h * s / 2);
  if (o.facing < 0) G.scale(-1, 1); if (o.alpha !== undefined) G.globalAlpha *= o.alpha;
  const sx = i * PXH_CELL + (PXH_CELL - w >> 1), sy = PXH_CELL - h >> 1;
  G.drawImage(im, sx, sy, w, h, -w * s / 2, -h * s / 2, w * s, h * s); G.restore();
  return true;
}
/** Largest whole-pixel size of head `key` that fits an icon of radius r. */
function pxh_iconScale(key, r) { const b = PXH_HEADS[key] || PXH_HEADS.bare, m = r * 3.1; return [2, 1.5, 1].find(s => b[1] * s <= m && b[2] * s <= m) || 1; }
const pxh_prevIcon = drawSkullIcon;
drawSkullIcon = function (x, y, key, color, facing = 1, r = 12) {
  if (!PX_IMG['hero-heads.png']) return pxh_prevIcon(x, y, key, color, facing, r);
  if (an_iconHero(key, color) && PXH_HEADS[key]) {
    const c = SK(key).color, o = { facing };
    if (pxh_same(color, AN_ICON_LOCKED)) Object.assign(o, { wash: color, k: 0.92 }); else if (!pxh_same(color, c)) Object.assign(o, { wash: [150, 146, 164], mul: true });
    return void px_skullIcon(key, x, y, pxh_iconScale(key, r), o);
  }
  px_skullIcon('bare', x, y, r >= 13 ? 2 : r >= 8 ? 1.5 : 1, { facing, wash: color, mul: true }); // bones of the rooms, map marks
};

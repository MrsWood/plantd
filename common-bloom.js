// Sourced common garden-type estimates for the northern US Midwest. Exact
// aliases only; a garden-type window is not a promise about a specific cultivar.
// Sources report months or broad seasons; broad seasons are approximated below.
const COMMON_BLOOM = (() => {
  const ill='https://extension.illinois.edu/flowers/',iowa='https://yardandgarden.extension.iastate.edu/';
  const bulbs=iowa+'faq/what-spring-blooming-bulbs-are-best-iowa';
  const spring=iowa+'faq/what-perennials-bloom-early-spring';
  const may=iowa+'how-to/may-blooming-perennials';
  const summer=iowa+'how-to/summer-blooming-perennials';
  const fall=iowa+'faq/which-perennials-bloom-late-summerearly-fall';
  const trees=iowa+'how-to/spring-flowering-trees-iowa';
  const shrubs=iowa+'how-to/early-spring-flowering-shrubs-landscape';
  const lateShrubs=iowa+'how-to/summer-blooming-shrubs-iowa';
  const stone='https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-stone-fruits-in-the-home-garden';
  // [aliases, first and last month, representative display color, source, typical form]
  const records=[
    ['daffodil|daffodils|narcissus|jonquil',3,5,'yellow',bulbs,'bulb'],
    ['tulip|tulips|tulipa',3,5,'pink',bulbs,'bulb'],
    ['crocus|crocuses',3,4,'purple',bulbs,'bulb'],
    ['snowdrop|snowdrops|galanthus',3,4,'white',bulbs,'bulb'],
    ['hyacinth|hyacinths|hyacinthus',3,5,'purple',bulbs,'bulb'],
    ['grape hyacinth|muscari',3,5,'blue',bulbs,'bulb'],
    ['winter aconite|eranthis',3,4,'yellow',bulbs,'bulb'],
    ['glory of the snow|chionodoxa',3,4,'blue',bulbs,'bulb'],
    ['scilla|siberian squill',3,5,'blue',bulbs,'bulb'],
    ['hellebore|lenten rose|helleborus',3,4,'pink',spring,'perennial'],
    ['pasque flower|pulsatilla',3,4,'purple',spring,'perennial'],
    ['brunnera|heartleaf brunnera|perennial forget me not',3,4,'blue',spring,'perennial'],
    ['peony|peonies|paeonia',5,6,'pink',ill+'peony','perennial'],
    ['daylily|daylilies|hemerocallis',5,9,'orange',ill+'daylily','perennial'],
    ['hosta|hostas|plantain lily',6,8,'purple',ill+'plantain-lily-hosta','perennial'],
    ['iris|irises|bearded iris',5,6,'purple',may,'perennial'],
    ['siberian iris',5,6,'purple',ill+'siberian-iris','perennial'],
    ['ornamental allium|allium flower|ornamental onion',5,6,'purple',may,'bulb'],
    ['false indigo|baptisia',5,6,'blue',may,'perennial'],
    ['blue star|amsonia',5,6,'blue',may,'perennial'],
    ['coneflower|purple coneflower|echinacea|echinacea purpurea',6,8,'purple',ill+'purple-coneflower','perennial'],
    ['black eyed susan|black eyed susans|rudbeckia',7,10,'yellow',ill+'black-eyed-susan-0','perennial'],
    ['shasta daisy|leucanthemum',6,8,'white',summer,'perennial'],
    ['spike speedwell|veronica',6,8,'blue',summer,'perennial'],
    ['queen of the prairie|filipendula',6,8,'pink',summer,'perennial'],
    ['yarrow|achillea',6,8,'yellow',summer,'perennial'],
    ['big betony|stachys',7,8,'purple',summer,'perennial'],
    ['blackberry lily|iris domestica',7,8,'orange',summer,'perennial'],
    ['joe pye weed|eutrochium',7,8,'pink',summer,'perennial'],
    ['rattlesnake master|eryngium yuccifolium',7,8,'white',summer,'perennial'],
    ['butterfly weed|asclepias tuberosa',7,8,'orange',ill+'butterfly-weed','perennial'],
    ['garden phlox|phlox paniculata',7,9,'pink',ill+'garden-phlox','perennial'],
    ['creeping phlox|phlox subulata',3,5,'pink',ill+'garden-phlox','perennial'],
    ['delphinium|hybrid bee delphinium',6,7,'blue',ill+'hybrid-bee-delphinium','perennial'],
    ['perennial salvia|salvia nemorosa',6,8,'purple',ill+'perennial-salvia','perennial'],
    ['threadleaf coreopsis|coreopsis verticillata',6,10,'yellow',ill+'threadleaf-coreopsis','perennial'],
    ['aster|asters|bushy aster|fall aster',8,10,'purple',ill+'bushy-aster','perennial'],
    ['garden mum|mum|mums|chrysanthemum',8,10,'orange',fall,'perennial'],
    ['marigold|marigolds|tagetes',5,10,'orange',ill+'marigold','annual'],
    ['zinnia|zinnias',5,9,'pink',ill+'zinnia','annual'],
    ['petunia|petunias',5,10,'pink',ill+'petunia','annual'],
    ['cosmos',6,10,'pink',ill+'cosmos','annual'],
    ['begonia|wax begonia|begonias',5,10,'red',ill+'begonia','annual'],
    ['snapdragon|snapdragons|antirrhinum',5,10,'pink',ill+'snapdragon','annual'],
    ['pansy|pansies|viola',3,10,'purple',ill+'pansy-viola','annual'],
    ['bedding geranium|geranium|pelargonium',5,10,'red',ill+'geranium','annual'],
    ['impatiens',5,10,'pink',ill+'impatiens','annual'],
    ['calibrachoa|million bells',5,10,'purple',ill+'calibrachoa','annual'],
    ['annual salvia|salvia farinacea',5,10,'blue',ill+'salvia','annual'],
    ['hydrangea|hydrangeas|smooth hydrangea|annabelle hydrangea|panicle hydrangea',6,8,'white',iowa+'how-to/hydrangeas-iowa','shrub'],
    ['rose|roses|shrub rose|repeat flowering rose',6,9,'pink',iowa+'how-to/growing-roses-iowa','shrub'],
    ['potentilla',6,8,'yellow',lateShrubs,'shrub'],
    ['japanese spirea|spiraea japonica',6,8,'pink',lateShrubs,'shrub'],
    ['forsythia',3,4,'yellow',shrubs,'shrub'],
    ['star magnolia|magnolia stellata',4,4,'white',iowa+'faq/what-shrubs-bloom-early-spring','tree'],
    ['saucer magnolia|magnolia|deciduous magnolia',3,5,'pink',trees,'tree'],
    ['serviceberry|serviceberries|amelanchier|juneberry',4,4,'white',trees,'tree'],
    ['redbud|eastern redbud|cercis canadensis',3,5,'pink',trees,'tree'],
    ['crabapple|flowering crabapple|flowering cherry',4,5,'pink',trees,'tree'],
    ['lilac|common lilac|syringa',5,5,'purple',may,'shrub'],
    ['dogwood|flowering dogwood',3,5,'white',iowa+'how-to/dogwoods-iowa-landscapes','tree'],
    ['cherry|peach|plum|apricot',3,5,'white',stone,'tree'],
    ['clematis',5,9,'purple',iowa+'how-to/growing-clematis-iowa','perennial'],
    ['bleeding heart|dicentra spectabilis|lamprocapnos spectabilis',5,6,'pink',ill+'old-fashion-bleeding-heart','perennial'],
    ['fringed bleeding heart|dicentra formosa',5,8,'pink',ill+'fringed-leaf-bleeding-heart','perennial'],
    ['bee balm|monarda|monarda didyma',7,9,'red','https://web.extension.illinois.edu/hortanswers/plantdetail.cfm?PlantID=857&PlantTypeID=14','perennial'],
    ['lily|lilies|lilium|asiatic lily|oriental lily',6,9,'orange',iowa+'how-to/fall-blooming-bulbs','bulb'],
    ['dahlia|dahlias',6,9,'pink',iowa+'how-to/how-overwinter-tender-perennials','annual'],
    ['autumn joy sedum|sedum autumn joy|hylotelephium',8,10,'pink','https://hort.extension.wisc.edu/fall-flowers-fuel-monarch-flights/','perennial'],
    ['goldenrod|solidago',8,10,'yellow','https://hort.extension.wisc.edu/fall-flowers-fuel-monarch-flights/','perennial'],
    ['sunflower|sunflowers|helianthus annuus',6,9,'yellow','https://hort.extension.wisc.edu/fall-flowers-fuel-monarch-flights/','annual'],
    ['anise hyssop|agastache foeniculum',7,8,'purple','https://hort.extension.wisc.edu/articles/anise-hyssop-agastache-foeniculum/','perennial'],
    ['blueberry|blueberries',3,5,'white',iowa+'article/2016/04-08/blueberry.html','shrub'],
    ['apple|apple tree',3,5,'white',iowa+'how-to/spray-schedule-home-apple-trees','tree'],
    ['hawthorn|kousa dogwood|pagoda dogwood',3,5,'white',iowa+'faq/what-trees-bloom-spring','tree'],
    ['strawberry|strawberries|fragaria',5,6,'white','https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-strawberries-in-the-home-garden','perennial']
  ];
  const map=new Map();
  const key=name=>String(name||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\s*\([^)]*\)\s*$/,'').replace(/[^a-z0-9]+/g,' ').trim();
  for(const [aliases,start,end,color,source,form] of records){
    const months=Array.from({length:end-start+1},(_,i)=>start+i);
    const names=aliases.split('|');
    const info={months,color,source,form,kind:'common',name:names[0],period:'Approximate Midwest garden-type window'};
    for(const alias of names)map.set(key(alias),info);
  }
  return {count:records.length,lookup(plant){const name=key(plant?.name);return map.get(name)||map.get(name.replace(/\s+(trees?|plants?|bushes?)$/,''))||map.get(key(plant?.scientificName))||null;}};
})();

/**
 * Scenery Image Prompt
 */
module.exports = (context) => {
    const {
        spotName,
        cityName,
        countryName,
        event_name,
        petType = 'cat',
        retryLevel = 0 // 0: DEFAULT(EVENT), 1: SPOT, 2: CITY, 3: COUNTRY
    } = context;

    const petLabel = petType === 'dog' ? '狗' : '猫';

    // Geographical Granularity Logic
    let locationParts = [];
    if (retryLevel <= 3) locationParts.push(countryName);
    if (retryLevel <= 2) locationParts.push(cityName);
    if (retryLevel <= 1) locationParts.push(spotName);
    const location = locationParts.filter(Boolean).join(' ');

    // 1. Subject (Reference)
    const subject = `参考上传图片中的${petLabel}形象。`;

    // 2. Action (Realistic Scenery Snap)
    // Only include event_name if we are at Level 0 (DEFAULT)
    const eventDesc = (retryLevel === 0 && event_name && event_name !== spotName) ? `，正在体验"${event_name}"` : '';
    const action = `主体是这只${petLabel}，此时它正置身于风景之中${eventDesc}，神情怡然自得，仿佛也是风景的一部分。`;

    // 3. Environment
    const env = `背景是${location}的真实宏大风景，有着极强的代入感。`;

    // 4. Style (Mundane Realistic Snap)
    const style = "风格是一张极其平凡无奇的、由相机随手抓拍的照片，构图自然甚至略显随意，略带运动模糊，光线真实，呈现出一种真实的、随手抓拍的现场感。图片比例9:16。";

    return `${subject}${action}${env}${style}`;
};

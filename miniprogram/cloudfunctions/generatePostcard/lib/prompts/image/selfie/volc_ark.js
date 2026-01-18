module.exports = function (context) {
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

    // 2. Action (Interaction with Event)
    // Only include event_name if we are at Level 0 (DEFAULT)
    const eventDesc = (retryLevel === 0 && event_name && event_name !== spotName) ? `，正在体验"${event_name}"` : '';
    const action = `主体是这只${petLabel}，它正对着镜头自拍${eventDesc}，表情非常开心，呆萌可爱，眼睛睁得大大的，占据画面前景约三分之一。`;

    // 3. Environment
    const env = `背景是${location}的真实场景。`;

    // 4. Style (Mundane iPhone Selfie)
    const style = "风格是一张极其平凡无奇的iPhone自拍照，构图混乱随意，略带运动模糊，光线不均导致的轻微过曝，呈现出一种真实的、随手抓拍的平庸感。图片比例9:16。";

    // Combine into coherent natural language
    return `${subject}${action}${env}${style}`;
};

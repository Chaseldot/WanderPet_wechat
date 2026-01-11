// components/polaroid-card/index.js
Component({
    properties: {
        imageUrl: {
            type: String,
            value: ''
        },
        title: {
            type: String,
            value: ''
        },
        content: {
            type: String,
            value: ''
        },
        location: {
            type: String,
            value: ''
        },
        date: {
            type: String,
            value: ''
        },
        petName: {
            type: String,
            value: ''
        }
    },

    methods: {
        onPreview() {
            this.triggerEvent('preview', { imageUrl: this.data.imageUrl });
        },
        onDetail() {
            this.triggerEvent('detail', {});
        }
    }
})

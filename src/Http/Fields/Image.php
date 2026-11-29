<?php

namespace SchoolAid\Nadota\Http\Fields;

use Illuminate\Http\Request;
use Illuminate\Database\Eloquent\Model;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Fields\Enums\FieldType;

class Image extends File
{
    protected ?int $maxImageWidth = null;
    protected ?int $maxImageHeight = null;
    protected bool $showPreview = true;
    protected array $thumbnailSizes = [];
    protected ?string $alt = null;
    protected bool $rounded = false;
    protected bool $square = false;
    protected ?string $previewSize = null;
    protected bool $lazy = true;
    protected ?string $placeholder = null;
    protected bool $showOnIndexPreview = true;
    protected ?string $convertFormat = null;
    protected ?int $compressionQuality = null;

    public function __construct(string $name, string $attribute)
    {
        // File::__construct only takes (name, attribute) and hard-codes the file type/component
        Field::__construct($name, $attribute, FieldType::IMAGE->value, static::safeConfig('nadota.fields.image.component', 'FieldImage'));

        // Set default accepted types to common image formats
        $this->acceptedTypes = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

        // Set the default max size to 5MB for images
        $this->maxSize = static::safeConfig('nadota.fields.image.max_size', 5 * 1024 * 1024);
    }

    /**
     * Set maximum image dimensions.
     */
    public function maxImageDimensions(int $width, int $height): static
    {
        $this->maxImageWidth = $width;
        $this->maxImageHeight = $height;
        return $this;
    }

    /**
     * Set maximum image width.
     */
    public function maxImageWidth(int $width): static
    {
        $this->maxImageWidth = $width;
        return $this;
    }

    /**
     * Set maximum image height.
     */
    public function maxImageHeight(int $height): static
    {
        $this->maxImageHeight = $height;
        return $this;
    }

    /**
     * Show or hide preview of the image.
     */
    public function preview(bool $show = true): static
    {
        $this->showPreview = $show;
        return $this;
    }

    /**
     * Define thumbnail sizes to generate.
     */
    public function thumbnails(array $sizes): static
    {
        $this->thumbnailSizes = $sizes;
        return $this;
    }

    /**
     * Set alt text attribute for the image.
     */
    public function alt(string $alt): static
    {
        $this->alt = $alt;
        return $this;
    }

    /**
     * Display the image with rounded corners.
     */
    public function rounded(bool $rounded = true): static
    {
        $this->rounded = $rounded;
        return $this;
    }

    /**
     * Display the image as a square (aspect ratio 1:1).
     */
    public function squared(bool $square = true): static
    {
        $this->square = $square;
        return $this;
    }

    /**
     * Display the image as a circle.
     */
    public function circle(): static
    {
        $this->rounded = true;
        $this->square = true;
        return $this;
    }

    /**
     * Set the preview size (e.g., 'small', 'medium', 'large', or specific pixels like '200px').
     */
    public function previewSize(string $size): static
    {
        $this->previewSize = $size;
        return $this;
    }

    /**
     * Enable/disable lazy loading for the image.
     */
    public function lazy(bool $lazy = true): static
    {
        $this->lazy = $lazy;
        return $this;
    }

    /**
     * Set a placeholder image URL or base64 string.
     */
    public function placeholder(string $placeholder): static
    {
        $this->placeholder = $placeholder;
        return $this;
    }

    /**
     * Disable preview on index view (useful for performance).
     */
    public function disablePreviewOnIndex(): static
    {
        $this->showOnIndexPreview = false;
        return $this;
    }

    /**
     * Accept only specific image formats.
     */
    public function acceptImages(): static
    {
        $this->acceptedTypes = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'];
        return $this;
    }

    /**
     * Accept only web-safe image formats.
     */
    public function webSafe(): static
    {
        $this->acceptedTypes = ['jpg', 'jpeg', 'png', 'webp'];
        return $this;
    }

    /**
     * Convert uploaded image to a specific format.
     */
    public function convertTo(string $format): static
    {
        $this->convertFormat = $format;
        return $this;
    }

    /**
     * Convenience method for setting only width constraint.
     */
    public function imageWidth(int $width): static
    {
        return $this->maxImageWidth($width);
    }

    /**
     * Convenience method for setting only height constraint.
     */
    public function imageHeight(int $height): static
    {
        return $this->maxImageHeight($height);
    }

    /**
     * Set image quality for compression (1-100).
     */
    public function quality(int $quality): static
    {
        $this->compressionQuality = min(100, max(1, $quality));
        return $this;
    }

    protected function getUploadRules(): array
    {
        $rules = parent::getUploadRules();

        // Laravel's image rule rejects svg, so leave svg to the accepted types rule
        if (!in_array('svg', array_map(fn ($type) => strtolower(ltrim($type, '.')), $this->acceptedTypes), true)) {
            $rules[] = 'image';
        }

        $constraints = [];

        if ($this->maxImageWidth !== null) {
            $constraints[] = "max_width={$this->maxImageWidth}";
        }

        if ($this->maxImageHeight !== null) {
            $constraints[] = "max_height={$this->maxImageHeight}";
        }

        if (!empty($constraints)) {
            $rules[] = 'dimensions:' . implode(',', $constraints);
        }

        return $rules;
    }

    public function resolve(Request $request, Model $model, ?ResourceInterface $resource): mixed
    {
        $fileData = parent::resolve($request, $model, $resource);

        if (!$fileData) {
            return null;
        }

        // Add image-specific information
        $imageData = array_merge($fileData, [
            'isImage' => true,
            'showPreview' => $this->showPreview,
            'alt' => $this->alt ?: $this->fieldData->label,
            'thumbnails' => $this->getThumbnails($fileData['path']),
            'dimensions' => $this->getImageDimensions($fileData['path']),
        ]);

        return $imageData;
    }

    /**
     * Get thumbnail URLs for different sizes.
     */
    protected function getThumbnails(string $path): array
    {
        if (empty($this->thumbnailSizes) || !$path) {
            return [];
        }

        $thumbnails = [];
        $disk = $this->disk ?? config('filesystems.default');

        foreach ($this->thumbnailSizes as $size => $dimensions) {
            $thumbnailPath = $this->generateThumbnailPath($path, $size);
            
            try {
                if (\Storage::disk($disk)->exists($thumbnailPath)) {
                    $thumbnails[$size] = [
                        'path' => $thumbnailPath,
                        'url' => \Storage::disk($disk)->url($thumbnailPath),
                        'width' => $dimensions['width'] ?? null,
                        'height' => $dimensions['height'] ?? null,
                    ];
                }
            } catch (\Exception $e) {
                // Thumbnail doesn't exist or can't be accessed
                continue;
            }
        }

        return $thumbnails;
    }

    /**
     * Generate a thumbnail path based on original path and size.
     */
    protected function generateThumbnailPath(string $path, string $size): string
    {
        $pathInfo = pathinfo($path);
        return $pathInfo['dirname'] . '/thumbs/' . $pathInfo['filename'] . '_' . $size . '.' . $pathInfo['extension'];
    }

    /**
     * Get image dimensions.
     */
    protected function getImageDimensions(string $path): ?array
    {
        if (!$path) {
            return null;
        }

        $disk = $this->disk ?? config('filesystems.default');
        
        try {
            $fullPath = \Storage::disk($disk)->path($path);
            
            if (file_exists($fullPath)) {
                $imageSize = getimagesize($fullPath);
                if ($imageSize) {
                    return [
                        'width' => $imageSize[0],
                        'height' => $imageSize[1],
                        'type' => $imageSize[2],
                        'ratio' => round($imageSize[0] / $imageSize[1], 2),
                    ];
                }
            }
        } catch (\Exception $e) {
            // Can't get dimensions
        }

        return null;
    }

    /**
     * Whether the request is the index listing: GET {api-prefix}/{resourceKey}/resource.
     */
    protected function isIndexRequest(Request $request): bool
    {
        return $request->routeIs('*resource.index')
            || ($request->isMethod('GET') && $request->is('*/resource'));
    }

    protected function getProps(Request $request, ?Model $model, ?ResourceInterface $resource): array
    {
        $props = parent::getProps($request, $model, $resource);

        // Determine if preview should be shown based on context
        $showPreview = $this->showPreview;
        if (!$this->showOnIndexPreview && $this->isIndexRequest($request)) {
            $showPreview = false;
        }

        return array_merge($props, [
            'maxImageWidth' => $this->maxImageWidth,
            'maxImageHeight' => $this->maxImageHeight,
            'showPreview' => $showPreview,
            'thumbnailSizes' => $this->thumbnailSizes,
            'alt' => $this->alt,
            'isImage' => true,
            'rounded' => $this->rounded,
            'square' => $this->square,
            'previewSize' => $this->previewSize,
            'lazy' => $this->lazy,
            'placeholder' => $this->placeholder,
            'convertFormat' => $this->convertFormat,
            'compressionQuality' => $this->compressionQuality,
        ]);
    }
}
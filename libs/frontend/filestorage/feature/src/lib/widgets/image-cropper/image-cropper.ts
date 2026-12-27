import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiIcon, TuiNumberFormat, TuiSlider, TuiTextfield } from '@taiga-ui/core';
import type { CropperImage, CropperSelection } from 'cropperjs';
import 'cropperjs';
import { TuiInputSlider } from '@taiga-ui/kit';

@Component({
  selector: 'app-image-cropper',
  imports: [TuiButton, TuiIcon, FormsModule, TuiSlider, TuiTextfield, TuiInputSlider, TuiNumberFormat],
  templateUrl: './image-cropper.html',
  styleUrl: './image-cropper.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // We use webcomponents, so...
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ImageCropper {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly cropperImageRef = viewChild<ElementRef<CropperImage>>('cropperImageRef');
  private readonly cropperSelectionRef = viewChild<ElementRef<CropperSelection>>('cropperSelectionRef');

  /**
   * Input image as url or `File`
   */
  readonly source = input<string | File | null>(null);

  readonly imageBoxWidth = input(200);

  readonly imageBoxHeight = input(200);

  /**
   * Show cropper-preview aside of cropper editor
   */
  readonly showCropperPreview = input(false);

  /**
   * Initial output width. Real output width can set by user.
   */
  readonly initialOutputWidth = input(500);

  protected readonly imageSourceAsUrl = signal<string | null>(null);

  protected readonly hasSource = computed(() => this.source() !== null);

  protected readonly fineRotation = signal(0);

  protected readonly outputWidth = linkedSignal<number | null>(() => {
    return this.initialOutputWidth();
  });

  protected readonly maxOutputWidth = 2000;

  constructor() {
    effect(onCleanup => {
      const source = this.source();

      if (!(source instanceof File)) {
        this.imageSourceAsUrl.set(source);
        return;
      }

      if (!isPlatformBrowser(this.platformId)) {
        this.imageSourceAsUrl.set(null);
        return;
      }

      const url = URL.createObjectURL(source);
      this.imageSourceAsUrl.set(url);
      onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  /**
   * Extract result as `Blob`.
   *
   * type, quality: same parameters as in `HTMLCanvasElement.toBlob`
   */
  async fetchResult({type, quality}: {
    type?: Parameters<HTMLCanvasElement['toBlob']>[1];
    quality?: Parameters<HTMLCanvasElement['toBlob']>[2];
  } = {}): Promise<Blob | null> {
    const selection = this.cropperSelectionRef()?.nativeElement;
    const cropperImage = this.cropperImageRef()?.nativeElement;
    if (!selection || !cropperImage) return null;

    try {
      const outputWidth = this.outputWidth();
      const canvasOptions = {
        width: outputWidth || undefined,
      };
      const croppedCanvas = await selection.$toCanvas(canvasOptions);
      if (!croppedCanvas) return null;
      return new Promise<Blob | null>(resolve => {
        croppedCanvas.toBlob(
          resolve,
          type,
          quality,
        );
      });
    } catch {
      return null;
    }
  }

  protected rotate90() {
    const imageEl = this.cropperImageRef()?.nativeElement;
    if (!imageEl) return;

    imageEl.$rotate('90deg');
    imageEl.$center('contain');
  }

  protected onFineRotationChange(value: number) {
    const imageEl = this.cropperImageRef()?.nativeElement;
    if (!imageEl) return;

    const delta = value - this.fineRotation();
    if (delta !== 0) {
      imageEl.$rotate(`${delta}deg`);
      imageEl.$center('contain');
    }
    this.fineRotation.set(value);
  }

  protected zoomIn() {
    const imageEl = this.cropperImageRef()?.nativeElement;
    if (!imageEl) return;
    imageEl.$zoom(0.1);
  }

  protected zoomOut() {
    const imageEl = this.cropperImageRef()?.nativeElement;
    if (!imageEl) return;
    imageEl.$zoom(-0.1);
  }

  protected flipHorizontal() {
    const imageEl = this.cropperImageRef()?.nativeElement;
    if (!imageEl) return;
    imageEl.$scale(-1, 1);
  }

  protected flipVertical() {
    const imageEl = this.cropperImageRef()?.nativeElement;
    if (!imageEl) return;
    imageEl.$scale(1, -1);
  }

  protected resetAll() {
    const imageEl = this.cropperImageRef()?.nativeElement;
    if (!imageEl) return;
    imageEl.$resetTransform();
    imageEl.$center('contain');
    this.fineRotation.set(0);
  }
}

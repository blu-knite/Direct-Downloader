<?php

declare(strict_types=1);

use DirectDownloader\Http\ResolveUrlController;
use Illuminate\Support\Facades\Route;

Route::post('/resolve', ResolveUrlController::class)->name('resolve');

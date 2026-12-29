<?php

declare(strict_types=1);

namespace DirectDownloader;

use Pterodactyl\Extensions\ExtensionProvider;

final class DirectDownloaderProvider extends ExtensionProvider
{
    public function boot(): void
    {
        // Mounts routes/server.php at /api/client/servers/{server}/extensions/direct-downloader.
        $this->registerApiRoutes();
    }
}

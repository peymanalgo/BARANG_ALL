<?php
/** Home page: the site sections in the order configured in the control panel. @var App\Site\SiteData $sd @var bool $isHome */
$section = static function (string $name) use ($sd): string {
    return $sd->sectionEnabled($name) ? \App\Core\View::fetch('sections/' . $name, get_defined_vars()) : '';
};
?>
<?= $section('hero') ?>
<?= $section('story') ?>
<?= $section('film') ?>
<?= $section('system') ?>
<?= $section('services') ?>
<?= $section('knowledge') ?>
<?= $section('partnership') ?>

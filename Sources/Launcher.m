#import <Cocoa/Cocoa.h>

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        NSBundle *bundle = [NSBundle mainBundle];
        NSString *scriptPath = [bundle pathForResource:@"EnvSwitcher" ofType:@"js"];
        if (scriptPath == nil) {
            return 1;
        }

        NSTask *task = [[NSTask alloc] init];
        [task setLaunchPath:@"/usr/bin/osascript"];
        [task setArguments:@[@"-l", @"JavaScript", scriptPath]];
        [task launch];
        [task waitUntilExit];
        return (int)[task terminationStatus];
    }
}
